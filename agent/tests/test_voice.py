from types import SimpleNamespace

import pytest
from fastapi.testclient import TestClient
from google.genai import errors

import main
from sherif_agent import limits, voice

URL = "/api/agent/transcribe"
WEBM = {"Content-Type": "audio/webm;codecs=opus"}
client = TestClient(main.app)


@pytest.fixture
def heard(monkeypatch):
    """Agent on, with a scripted transcript instead of a call to Gemini."""
    calls = []

    def script(text):
        async def fake(audio, mime):
            calls.append((audio, mime))
            if isinstance(text, Exception):
                raise text
            return voice.Heard(text, 0.0004)

        monkeypatch.setattr(voice, "transcribe", fake)
        return calls

    monkeypatch.setattr(main, "agent_ready", lambda: True)
    return script


def test_recording_becomes_text(heard):
    calls = heard("شريف عمل إيه في RentHub؟")
    r = client.post(URL, content=b"audio", headers=WEBM)
    assert r.status_code == 200 and r.json() == {"text": "شريف عمل إيه في RentHub؟"}
    assert calls == [(b"audio", "audio/webm")]


def test_silence_and_outage_have_their_own_codes(heard):
    heard("")
    r = client.post(URL, content=b"audio", headers=WEBM)
    assert r.status_code == 422 and r.json() == {"code": "no_speech"}
    heard(voice.Unavailable())
    r = client.post(URL, content=b"audio", headers=WEBM)
    assert r.status_code == 503 and r.json() == {"code": "internal"}


def test_bad_uploads_never_reach_the_model(heard):
    calls = heard("x")
    assert client.post(URL, content=b"<html>", headers={"Content-Type": "text/html"}).status_code == 415
    assert client.post(URL, content=b"", headers=WEBM).status_code == 400
    assert client.post(URL, content=b"0" * (voice.MAX_BYTES + 1), headers=WEBM).status_code == 413
    assert calls == []


def test_long_transcript_fits_a_question(heard):
    heard("word " * 1000)
    assert len(client.post(URL, content=b"audio", headers=WEBM).json()["text"]) <= main.MAX_MESSAGE


def test_a_recording_is_charged_to_the_visitor(heard, memory_limiter):
    heard("hi there")
    client.post(URL, content=b"a", headers=WEBM)
    assert [round(v, 6) for (key, bucket), v in memory_limiter.spent.items() if key == "site" and bucket[0] == "d"] == [0.0004]


def test_recordings_are_limited_per_visitor(heard):
    calls = heard("hi there")
    codes = [client.post(URL, content=b"a", headers=WEBM).status_code for _ in range(limits.VOICE_PER_HOUR + 1)]
    assert codes[:-1] == [200] * limits.VOICE_PER_HOUR and codes[-1] == 429
    assert len(calls) == limits.VOICE_PER_HOUR


def fake_gemini(*replies):
    """A client whose models answer (or fail) in turn, and that records which were asked."""
    asked, left = [], list(replies)

    async def generate_content(model, contents, config):
        asked.append(model)
        reply = left.pop(0)
        if isinstance(reply, Exception):
            raise reply
        usage = SimpleNamespace(prompt_token_count=1000, candidates_token_count=20, thoughts_token_count=None)
        return SimpleNamespace(text=reply, usage_metadata=usage)

    return SimpleNamespace(aio=SimpleNamespace(models=SimpleNamespace(generate_content=generate_content))), asked


async def test_second_model_steps_in():
    gemini, asked = fake_gemini(RuntimeError("quota"), '{"transcript": " Is he  open to work? "}')
    assert (await voice.transcribe(b"a", "audio/webm", gemini)).text == "Is he open to work?"
    assert asked == list(voice.MODELS)


async def test_empty_recording_is_no_speech_not_an_outage():
    empty = errors.ClientError(400, {"error": {"message": "the file or media data is empty"}})
    gemini, asked = fake_gemini(empty)
    assert (await voice.transcribe(b"a", "audio/webm", gemini)).text == ""
    assert len(asked) == 1
    bad_key = errors.ClientError(400, {"error": {"message": "API key not valid. Please pass a valid API key."}})
    gemini, asked = fake_gemini(bad_key)
    with pytest.raises(voice.Unavailable):
        await voice.transcribe(b"a", "audio/webm", gemini)
    quota = errors.ClientError(429, {"error": {"message": "quota"}})
    gemini, asked = fake_gemini(quota, '{"transcript": "hello"}')
    assert (await voice.transcribe(b"a", "audio/webm", gemini)).text == "hello"


async def test_unavailable_when_every_model_fails():
    gemini, _ = fake_gemini(RuntimeError("quota"), '{"transcript": "cut o')
    with pytest.raises(voice.Unavailable):
        await voice.transcribe(b"a", "audio/webm", gemini)
