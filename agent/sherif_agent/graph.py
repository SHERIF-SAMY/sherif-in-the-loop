"""The assistant's LangGraph graph (A1: knowledge Q&A and links; A2: input guard).

    START -> retrieve -> agent --(tool calls)--> tools -> agent --(no tool calls)--> END
             tools --(answer already written, only its links were missing)--> END
             retrieve --(guard flagged)--> END   (fixed refusal, no model call)
    START --(small talk)--> greet -> END         (no search, no tools)

`retrieve` searches the knowledge base with the visitor's message before the model runs, so
every answer is grounded (the model can't skip the search) and the common case needs one
model call instead of two. The model can still search again with a better query.
The input guard (guard.py) runs in the same node, in parallel with the search.
`greet` answers a bare "hi" or "شكرا" (smalltalk.py), where a search would find nothing.

A1 keeps the graph minimal on purpose. A2 adds input/output guards around it, and
A3 adds a confirm interrupt before any tool with a side effect.
"""


import asyncio
import json
import os
import time
import uuid
from dataclasses import dataclass
from typing import Literal

from langchain_core.exceptions import ModelAPIError, ModelConnectionError, ModelRateLimitError, ModelTimeoutError
from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import tool
from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.graph import END, START, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition

from . import links as link_registry
from .guard import REFUSAL, Guard, Screening
from .prompts import LANGUAGE, SMALL_TALK, SMALL_TALK_STYLE, SYSTEM
from .retrieval import Embedder, Store, hybrid_search
from .smalltalk import is_small_talk

MODEL = os.environ.get("AGENT_MODEL") or "gemini-3.5-flash-lite"  # set AGENT_MODEL to try another one locally
# Steps in when MODEL is overloaded, rate-limited or down. Google retires it on 2027-05-07.
FALLBACK_MODEL = "gemini-3.1-flash-lite"
HISTORY = 12  # messages sent to the model per turn; the full thread stays in the checkpoint
RECURSION_LIMIT = 10  # agent/tool round trips per turn


@dataclass
class Deps:
    llm: BaseChatModel
    store: Store
    embedder: Embedder
    fallback: BaseChatModel | None = None
    guard: Guard | None = None
    # provider errors that should switch to the fallback model (rate limits, 5xx, network)
    fallback_on: tuple[type[BaseException], ...] = (ModelRateLimitError, ModelAPIError, ModelConnectionError, ModelTimeoutError)


def gemini_llm(model: str = MODEL) -> BaseChatModel:
    from langchain_google_genai import ChatGoogleGenerativeAI

    return ChatGoogleGenerativeAI(  # reads GEMINI_API_KEY
        model=model,
        thinking_level="low",  # at "minimal" Flash-Lite misspells names it was just given (IC-ESI, 3 times in 20)
        max_output_tokens=800,
        timeout=20,
        max_retries=1,  # one attempt: a failure goes to the fallback model, or to a "busy" reply
        streaming=True,
    )


def _lang(config: RunnableConfig) -> Literal["en", "ar"]:
    return config.get("configurable", {}).get("lang", "en")


def build_tools(deps: Deps):
    Topic = Literal[tuple(link_registry.topics())]  # type: ignore[valid-type]

    @tool(response_format="content_and_artifact")
    async def search_knowledge(query: str, config: RunnableConfig) -> tuple[str, dict]:
        """Search the facts about Sherif: projects, Scoutriq, skills, awards, education, experience, contact.
        Use a short, specific query, in English or Arabic. Returns passages with a source_id."""
        t0 = time.perf_counter()
        hits = await hybrid_search(deps.store, deps.embedder, query, _lang(config), k=4)
        passages = [{"source_id": h.source_id, "title": h.title, "text": h.text} for h in hits]
        content = json.dumps(passages, ensure_ascii=False) if passages else "No matching facts found."
        return content, {"ms": round((time.perf_counter() - t0) * 1000), "arg": query, "sources": [h.source_id for h in hits]}

    @tool(response_format="content_and_artifact")
    async def get_links(topics: list[Topic], config: RunnableConfig) -> tuple[str, dict]:  # type: ignore[valid-type]
        """Get official links to show the visitor as cards. Topics: email, linkedin, github, huggingface,
        cv, site, this-site (the code of this site and its assistant), or a project (saari, saari-map (its map of the laws), renthub, fine-tuning, nl-to-sql, procurement-agents, booking-agent)."""
        t0 = time.perf_counter()
        found = link_registry.get_links(list(topics), _lang(config))
        content = json.dumps([{"topic": x["topic"], "label": x["label"]} for x in found], ensure_ascii=False)
        return content, {"ms": round((time.perf_counter() - t0) * 1000), "arg": ", ".join(topics), "links": found}

    return [search_knowledge, get_links]


def _recent(messages: list[BaseMessage], n: int = HISTORY) -> list[BaseMessage]:
    """Last n messages, starting at a visitor message so no tool result is cut from its call."""
    recent = messages[-n:]
    while recent and not isinstance(recent[0], HumanMessage):
        recent = recent[1:]
    return recent or messages[-1:]


def build_graph(deps: Deps, checkpointer: BaseCheckpointSaver | None = None):
    tools = build_tools(deps)
    search = tools[0]
    llm, plain = deps.llm.bind_tools(tools), deps.llm
    if deps.fallback is not None:
        llm = llm.with_fallbacks([deps.fallback.bind_tools(tools)], exceptions_to_handle=deps.fallback_on)
        plain = plain.with_fallbacks([deps.fallback], exceptions_to_handle=deps.fallback_on)

    def route(state: MessagesState) -> str:
        return "greet" if is_small_talk(state["messages"][-1].content) else "retrieve"

    async def greet(state: MessagesState, config: RunnableConfig):
        # Only what was said: without the tools bound, tool calls in the history make no sense.
        said = [m for m in _recent(state["messages"], 6) if isinstance(m, HumanMessage) or (m.type == "ai" and m.text)]
        lang = _lang(config)
        system = SystemMessage(SMALL_TALK.format(language=LANGUAGE[lang], style=SMALL_TALK_STYLE[lang]))
        reply = await plain.ainvoke([system, *said], config)
        return {"messages": [reply]}

    async def retrieve(state: MessagesState, config: RunnableConfig):
        """Screen the visitor's message and search with it, in parallel.

        The search is recorded as an ordinary search_knowledge call. If the guard flags the
        message, the turn ends here with a fixed refusal and the search result is dropped.
        """
        text = state["messages"][-1].content
        call = {"name": search.name, "args": {"query": text[:500]}, "id": f"pre_{uuid.uuid4().hex[:12]}", "type": "tool_call"}

        async def screen() -> tuple[Screening, int]:
            if deps.guard is None:
                return Screening(None), 0
            t0 = time.perf_counter()
            seen = await deps.guard.screen(text)
            return seen, round((time.perf_counter() - t0) * 1000)

        (seen, ms), result = await asyncio.gather(screen(), search.ainvoke(call, config))
        meta = {"guard": {"attack": seen.attack, "usd": seen.usd, "ms": ms}}
        if seen.attack:
            return {"messages": [AIMessage(REFUSAL[_lang(config)], response_metadata=meta)]}
        return {"messages": [AIMessage("", tool_calls=[call], response_metadata=meta), result]}

    def after_retrieve(state: MessagesState) -> str:
        return "agent" if state["messages"][-1].type == "tool" else END

    def after_tools(state: MessagesState) -> str:
        """If the answer was written in the same step that asked for its link cards, the turn is
        over: asked again, the model writes the whole answer a second time."""
        asked = next(m for m in reversed(state["messages"]) if isinstance(m, AIMessage))
        answered = len(asked.text.strip()) >= 60 and all(c["name"] == "get_links" for c in asked.tool_calls)
        return END if answered else "agent"

    async def agent(state: MessagesState, config: RunnableConfig):
        system = SystemMessage(SYSTEM.format(language=LANGUAGE[_lang(config)]))
        reply = await llm.ainvoke([system, *_recent(state["messages"])], config)
        return {"messages": [reply]}

    g = StateGraph(MessagesState)
    g.add_node("greet", greet)
    g.add_node("retrieve", retrieve)
    g.add_node("agent", agent)
    g.add_node("tools", ToolNode(tools))
    g.add_conditional_edges(START, route, {"greet": "greet", "retrieve": "retrieve"})
    g.add_edge("greet", END)
    g.add_conditional_edges("retrieve", after_retrieve, {"agent": "agent", END: END})
    g.add_conditional_edges("agent", tools_condition, {"tools": "tools", END: END})
    g.add_conditional_edges("tools", after_tools, {"agent": "agent", END: END})
    return g.compile(checkpointer=checkpointer)
