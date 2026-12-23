import hashlib

import pytest

from sherif_agent import kb, links
from sherif_agent.kb import terms, Chunk
from sherif_agent.retrieval import MemoryStore, hybrid_search, rrf


# --- kb ---------------------------------------------------------------------

def test_knowledge_file_has_both_languages_for_every_doc():
    docs = kb.load()["docs"]
    by_base = {}
    for d in docs:
        base, lang = d["id"].rsplit(".", 1)
        by_base.setdefault(base, set()).add(lang)
    assert by_base and all(v == {"en", "ar"} for v in by_base.values())


def test_chunks_are_stable_and_bounded():
    a, b = kb.chunks(), kb.chunks()
    assert [c.id for c in a] == [c.id for c in b]
    assert [c.hash for c in a] == [c.hash for c in b]
    assert len({c.id for c in a}) == len(a)
    assert all(len(c.text) <= kb.MAX_CHARS for c in a)


def test_split_respects_limit_and_keeps_text():
    text = "\n".join(["x" * 700, "y" * 700, "z" * 2000])
    parts = kb.split(text, max_chars=1000)
    assert all(len(p) <= 1000 for p in parts)
    assert "".join(parts).replace("\n", "") == text.replace("\n", "")


def test_arabic_normalization():
    assert kb.normalize("أحمد إسلام آمال مدرسة مستشفى") == "احمد اسلام امال مدرسه مستشفي"
    assert kb.normalize("مُدَرِّب") == "مدرب"


def test_terms_drop_stopwords_and_article():
    assert kb.terms("What did he build at Scoutriq?") == ["build", "scoutriq"]
    assert kb.terms("عمل إيه في الهاكاثونات؟") == ["هاكاثونات"]
    assert "fastapi" in kb.terms("Has he used FastAPI and asyncio?")


# --- links ------------------------------------------------------------------

def test_links_come_from_registry_only():
    got = links.get_links(["github", "renthub", "made-up", "github"], "en")
    assert [g["topic"] for g in got] == ["github", "renthub"]
    assert got[1]["url"] == "https://github.com/SHERIF-SAMY/Graduation_Project_FCI"
    assert links.get_links(["cv"], "ar")[0]["label"].startswith("الـ CV")


# --- fusion and search --------------------------------------------------------

def test_rrf_rewards_agreement():
    s = rrf([["a", "b", "c"], ["b", "c", "a"]])
    assert max(s, key=s.get) == "b"
    assert s["a"] == pytest.approx(1 / 61 + 1 / 63)


class HashEmbedder:
    """Deterministic bag-of-words vectors: enough to test the plumbing without an API."""

    dim = 256

    def _vec(self, text):
        v = [0.0] * self.dim
        for t in kb.terms(text):
            v[int(hashlib.md5(t.encode()).hexdigest(), 16) % self.dim] += 1.0
        return v

    async def embed_query(self, text):
        return self._vec(text)

    async def embed_documents(self, chunks):
        return [self._vec(c.search_text) for c in chunks]


@pytest.fixture(scope="module")
def store():
    cs = kb.chunks()
    import asyncio

    return MemoryStore(cs, asyncio.run(HashEmbedder().embed_documents(cs)))


async def test_finds_renthub_numbers(store):
    hits = await hybrid_search(store, HashEmbedder(), "async concurrent users 18.3", "en", k=3)
    assert hits[0].source_id == "project-renthub.en"


async def test_one_hit_per_fact_in_visitor_language(store):
    hits = await hybrid_search(store, HashEmbedder(), "RentHub", "ar", k=5)
    bases = [h.source_id.rsplit(".", 1)[0] for h in hits]
    assert len(bases) == len(set(bases))
    assert "project-renthub.ar" in [h.source_id for h in hits]


def test_chunk_hash_changes_with_text():
    a = Chunk("x#0", "x.en", "en", "T", "one", "u")
    b = Chunk("x#0", "x.en", "en", "T", "two", "u")
    assert a.hash != b.hash


class DownEmbedder(HashEmbedder):
    async def embed_query(self, text):
        raise RuntimeError("503 UNAVAILABLE")


async def test_keyword_search_survives_embedding_outage(store):
    hits = await hybrid_search(store, DownEmbedder(), "RentHub 18.3", "en", k=3)
    assert hits and hits[0].source_id.startswith("project-renthub")


def test_greeting_and_name_do_not_reach_the_keyword_search():
    assert terms("السلام عليكم، شريف كسب كام في E-GNITE؟") == ["كسب", "e-gnite"]
    assert terms("Hi there, how many teams were in IC-ESI?") == ["teams", "were", "ic-esi"]
