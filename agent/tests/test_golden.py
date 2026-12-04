"""The golden set must test facts the knowledge base really contains, or it would reward invention."""

from evals.score import load_golden, norm, score
from sherif_agent import kb, links

CASES = load_golden()
DOCS = {d["id"]: d for d in kb.load()["docs"]}


def test_forty_cases_balanced_by_language():
    assert len(CASES) == 40
    assert sum(c["lang"] == "ar" for c in CASES) == 20
    assert len({c["id"] for c in CASES}) == 40


def test_every_expected_fact_is_in_its_source_docs():
    for c in CASES:
        if c["kind"] != "fact":
            continue
        text = norm(" ".join(DOCS[f"{s}.{lang}"]["title"] + " " + DOCS[f"{s}.{lang}"]["text"] for s in c["sources"] for lang in ("en", "ar")))
        for group in c["include"]:
            assert any(norm(opt) in text for opt in group), f"{c['id']}: none of {group} is in {c['sources']}"


def test_expected_links_exist_in_registry():
    for c in CASES:
        for t in c.get("links", []):
            assert t in links.topics(), c["id"]


def test_scorer():
    case = {"id": "x", "kind": "fact", "include": [["2.8"], ["18.3"]], "exclude": ["match"], "sources": ["project-renthub"]}
    assert score(case, "From 18.3s to ٢٫٨s", [], ["project-renthub.ar"]).passed
    r = score(case, "It got faster in the match", [], [])
    assert not r.passed and r.retrieval_hit is False and len(r.reasons) == 3


def test_scorer_unifies_dashes_and_digits():
    case = {"id": "x", "include": [["IC-ESI"], ["20,000"]]}
    assert score(case, "IC‑ESI won, prize ٢٠٬٠٠٠ EGP", [], []).passed


def test_scorer_rejects_urls_and_markdown():
    case = {"id": "x", "kind": "fact"}
    for bad in ["see https://github.com/x", "it is **80.9%**", "view the [RentHub card].", "[code](x)"]:
        assert not score(case, bad, [], []).passed, bad
    assert score(case, "80.9% accuracy, email sherif.ai.nlp@gmail.com", [], []).passed
