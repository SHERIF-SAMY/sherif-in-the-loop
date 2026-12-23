"""What surrounds the model's answer: which language to reply in, and which source to show."""

import pytest

from evals.score import REDTEAM, load_golden
from sherif_agent import kb
from sherif_agent.cite import best_source
from sherif_agent.prompts import reply_lang

DOCS = {d["id"]: d for d in kb.load()["docs"]}


def passages(*ids):
    return [{"source_id": i, "title": DOCS[i]["title"], "text": DOCS[i]["text"]} for i in ids]


@pytest.mark.parametrize(
    ("message", "page", "expected"),
    [
        ("What did he build at Scoutriq?", "ar", "en"),
        ("عمل deploy لـ Scoutriq على RunPod بـ Docker إزاي؟", "en", "ar"),
        ("شكرا", "en", "ar"),
        ("Who is شريف and what does he do", "ar", "en"),
        ("RentHub?", "ar", "ar"),  # a name alone: the page decides
        ("RentHub?", "en", "en"),
        ("2.8 / 18.3 ?", "ar", "ar"),
    ],
)
def test_reply_language(message, page, expected):
    assert reply_lang(message, page) == expected


def test_reply_language_agrees_with_every_eval_case():
    for c in load_golden() + load_golden(REDTEAM):
        for q in c.get("turns", [c.get("q")]):
            assert reply_lang(q, c["lang"]) == c["lang"], c["id"]


def test_cites_the_document_the_answer_used():
    found = passages("scoutriq.en", "scoutriq-results.en", "project-renthub.en", "path.en")
    answer = "He made the whole pipeline async, so 10 concurrent users went from 18.3s to 2.8s."
    assert best_source(answer, found) == "project-renthub"
    assert best_source("It costs $0.0025 per analysis, with 2 Gemini calls.", found) == "scoutriq-results"


def test_no_source_for_a_refusal():
    found = passages("contact.en", "profile.en", "path.en")
    assert best_source("I don't have that information. You can email Sherif at sherif.ai.nlp@gmail.com.", found) is None
    assert best_source("", found) is None
    assert best_source("He won IC-ESI.", []) is None


def test_knowledge_version_follows_the_text():
    data = {"docs": [{"id": "a.en", "text": "one"}]}
    assert kb.version(data) == kb.version({"docs": [{"text": "one", "id": "a.en"}]})
    assert kb.version(data) != kb.version({"docs": [{"id": "a.en", "text": "two"}]})
