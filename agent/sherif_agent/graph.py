"""The assistant's LangGraph graph (A1: knowledge Q&A and links; A2: input guard).

    START -> retrieve -> agent --(tool calls)--> tools -> agent --(no tool calls)--> END
             retrieve --(guard flagged)--> END   (fixed refusal, no model call)

`retrieve` searches the knowledge base with the visitor's message before the model runs, so
every answer is grounded (the model can't skip the search) and the common case needs one
model call instead of two. The model can still search again with a better query.
The input guard (guard.py) runs in the same node, in parallel with the search.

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

from langchain_core.language_models import BaseChatModel
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage, SystemMessage
from langchain_core.runnables import RunnableConfig
from langchain_core.tools import tool
from langgraph.checkpoint.base import BaseCheckpointSaver
from langgraph.graph import END, START, MessagesState, StateGraph
from langgraph.prebuilt import ToolNode, tools_condition

from . import links as link_registry
from .guard import REFUSAL, Guard, blocked
from .prompts import LANGUAGE, SYSTEM
from .retrieval import Embedder, Store, hybrid_search

MODEL = os.environ.get("AGENT_MODEL") or "openai/gpt-oss-120b"  # set AGENT_MODEL to try another one locally
# Used when MODEL is rate-limited. On Groq's free tier each model has its own daily token
# quota, so the fallback roughly doubles how many questions the site can answer per day.
FALLBACK_MODEL = "openai/gpt-oss-20b"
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
    fallback_on: tuple[type[BaseException], ...] = (Exception,)


def groq_llm(model: str = MODEL) -> BaseChatModel:
    from langchain_groq import ChatGroq

    return ChatGroq(
        model=model,
        temperature=0.2,
        reasoning_effort="low",
        max_tokens=800,
        request_timeout=25,
        # No client retries: on a 429 the client would sleep out retry-after (minutes on a daily
        # quota). Failures go straight to the fallback model, or to a "busy" reply.
        max_retries=0,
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
        cv, site, this-site (the code of this site and its assistant), or a project (renthub, fine-tuning, nl-to-sql, procurement-agents, booking-agent)."""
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
    llm = deps.llm.bind_tools(tools)
    if deps.fallback is not None:
        llm = llm.with_fallbacks([deps.fallback.bind_tools(tools)], exceptions_to_handle=deps.fallback_on)

    async def retrieve(state: MessagesState, config: RunnableConfig):
        """Screen the visitor's message and search with it, in parallel.

        The search is recorded as an ordinary search_knowledge call. If the guard flags the
        message, the turn ends here with a fixed refusal and the search result is dropped.
        """
        text = state["messages"][-1].content
        call = {"name": search.name, "args": {"query": text[:500]}, "id": f"pre_{uuid.uuid4().hex[:12]}", "type": "tool_call"}

        async def screen() -> tuple[float | None, int]:
            if deps.guard is None:
                return None, 0
            t0 = time.perf_counter()
            score = await deps.guard.score(text)
            return score, round((time.perf_counter() - t0) * 1000)

        (score, ms), result = await asyncio.gather(screen(), search.ainvoke(call, config))
        if blocked(score):
            refusal = AIMessage(REFUSAL[_lang(config)], response_metadata={"guard": {"score": score, "ms": ms}})
            return {"messages": [refusal]}
        return {"messages": [AIMessage("", tool_calls=[call]), result]}

    def after_retrieve(state: MessagesState) -> str:
        return "agent" if state["messages"][-1].type == "tool" else END

    async def agent(state: MessagesState, config: RunnableConfig):
        system = SystemMessage(SYSTEM.format(language=LANGUAGE[_lang(config)]))
        reply = await llm.ainvoke([system, *_recent(state["messages"])], config)
        return {"messages": [reply]}

    g = StateGraph(MessagesState)
    g.add_node("retrieve", retrieve)
    g.add_node("agent", agent)
    g.add_node("tools", ToolNode(tools))
    g.add_edge(START, "retrieve")
    g.add_conditional_edges("retrieve", after_retrieve, {"agent": "agent", END: END})
    g.add_conditional_edges("agent", tools_condition, {"tools": "tools", END: END})
    g.add_edge("tools", "agent")
    return g.compile(checkpointer=checkpointer)
