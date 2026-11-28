import json

import pytest
from fastapi.testclient import TestClient

from app import config
from app.main import create_app
from app.voice import stt, tts


@pytest.fixture
def client(monkeypatch, tmp_path):
    monkeypatch.setenv("DATA_DIR", str(tmp_path / "data"))
    monkeypatch.setattr(config, "SAMPLES_DIR", tmp_path / "samples")
    monkeypatch.setattr(tts, "synthesize", lambda text, *, lang="hi": ("", b""))
    return TestClient(create_app())


def get_state(client, session="demo"):
    return client.get("/api/state", params={"session": session}).json()


def say(client, text, session="worker"):
    response = client.post("/api/turn?lang=hi", data={"text": text, "session": session, "lang": "hi"})
    assert response.status_code == 200, response.text
    return response.json()


def confirm(client, proposal_id, answer="yes"):
    response = client.post("/api/confirm", json={
        "session": "worker", "proposal_id": proposal_id, "answer": answer, "lang": "hi",
    })
    assert response.status_code == 200, response.text
    return response.json()


def test_reset_validation_precedence_and_restart(client):
    assert get_state(client, "worker")["lang"] == "hi"
    assert get_state(client, "query")["lang"] == "hi"
    opened = client.post("/api/reset?session=query", json={"session": "worker", "lang": "te"}).json()
    assert opened["session"] == "worker" and opened["lang"] == "te"
    assert opened["dialog"] == {
        "state": "IDLE", "prompt_te": "మీ లెక్క చెప్పండి.", "prompt_hi": "अपना हिसाब बोलिए।",
        "prompt_en": "Tell me your entry.", "pending": None, "retries": 0,
    }
    assert get_state(client, "query")["lang"] == "hi"
    pending = say(client, "ఇరవైఐదు పీసులు పన్నెండు రూపాయలు")["state"]
    assert pending["lang"] == "te"
    assert pending["dialog"]["pending"]["amount_paise"] == 30000
    for lang in (None, "en", "TE", ""):
        assert client.post("/api/reset", json={"session": "worker", "lang": lang}).status_code == 422
        assert get_state(client, "worker") == pending

    with TestClient(create_app()) as restarted:
        assert get_state(restarted, "worker") == pending
    reset = client.post("/api/reset?session=worker").json()
    assert reset["lang"] == "hi"
    assert reset["dialog"]["pending"] is None
    assert "prompt_te" not in reset["dialog"] and reset["dialog"]["retries"] == 0
    assert reset["rows"] == reset["contractor"]["rows"]
    assert [row["id"] for row in reset["rows"]] == ["seed-1", "seed-2", "seed-3"]
    assert all("day_te" not in row for row in reset["rows"])
    assert client.post("/api/reset", json={"lang": "te"}).json()["session"] == "demo"
    assert client.post("/api/reset", json={"session": "demo"}).json()["lang"] == "hi"


def test_session_health_and_sample_routing(client, monkeypatch):
    monkeypatch.setattr(stt, "is_available", lambda lang="hi": lang == "te")
    monkeypatch.setattr(tts, "is_available", lambda lang="hi": lang == "hi")
    monkeypatch.delenv("SARVAM_API_KEY", raising=False)
    assert client.get("/api/health").json() == {
        "ok": True, "lang": "hi", "stt": "unavailable", "tts": "ready", "cloud_voice": "key_not_set",
    }
    assert client.get("/api/health?lang=te").json() == {
        "ok": True, "lang": "te", "stt": "ready", "tts": "unavailable", "cloud_voice": "key_not_set",
    }
    assert client.get("/api/health?lang=invalid").status_code == 422
    assert get_state(client)["lang"] == "hi"

    hindi = {"id": "sat_qty", "label_hi": "पच्चीस पीस दिए", "label_en": "I delivered 25 pieces",
             "for_state": "IDLE", "url": "/assets/samples/sat_qty.wav"}
    telugu = {**hindi, "label_hi": "आज पच्चीस पीस दिए", "label_te": "ఈరోజు ఇరవై ఐదు పీసులు ఇచ్చాను",
              "label_en": "I delivered 25 pieces today", "url": "/assets/samples/te/sat_qty.wav"}
    assert client.get("/api/samples").json() == []
    for directory, sample, contents in (
        (config.SAMPLES_DIR, hindi, b"hi"), (config.SAMPLES_DIR / "te", telugu, b"te"),
    ):
        directory.mkdir()
        (directory / "manifest.json").write_text(json.dumps([sample], ensure_ascii=False), encoding="utf-8")
        (directory / "sat_qty.wav").write_bytes(contents)
        (directory / "private.wav").write_bytes(b"unlisted")

    assert client.get("/api/samples").json() == [hindi]
    client.post("/api/reset", json={"session": "worker", "lang": "te"})
    client.post("/api/reset", json={"lang": "te"})
    assert client.get("/api/samples").json() == [telugu]
    assert client.get("/api/samples?session=worker").json() == [telugu]
    assert client.get("/api/samples?session=separate").json() == [hindi]
    for sample, contents in ((hindi, b"hi"), (telugu, b"te")):
        response = client.get(sample["url"])
        assert response.headers["content-type"] == "audio/wav"
        assert response.content == contents
    assert client.get("/assets/samples/te/private.wav").status_code == 404

    calls = []

    def recognize(audio, grammar, *, lang="hi"):
        calls.append((audio, grammar, lang))
        return "ఈరోజు ఇరవైఐదు పీసులు" if len(calls) == 1 else "పన్నెండు"

    monkeypatch.setattr(stt, "transcribe", recognize)
    sample_turn = client.post("/api/turn", data={"session": "worker", "sample_id": "sat_qty", "lang": "hi"}).json()
    assert sample_turn["heard"] == {"transcript": "ఈరోజు ఇరవైఐదు పీసులు", "source": "sample", "grammar_state": "IDLE"}
    assert sample_turn["state"]["dialog"]["state"] == "ASK_RATE"
    uploaded = client.post("/api/turn", data={"session": "worker"}, files={"audio": ("user.wav", b"upload")}).json()
    assert uploaded["heard"] == {"transcript": "పన్నెండు", "source": "audio", "grammar_state": "ASK_RATE"}
    assert uploaded["state"]["dialog"]["state"] == "CONFIRM"
    assert uploaded["reply"]["audio_url"] is None
    assert calls == [(b"te", "IDLE", "te"), (b"upload", "ASK_RATE", "te")]
    (config.SAMPLES_DIR / "te" / "sat_qty.wav").unlink()
    assert client.get(telugu["url"]).status_code == 404
    assert client.post("/api/turn", data={"session": "worker", "sample_id": "sat_qty"}).status_code == 404
    assert client.post("/api/turn", data={"session": "worker", "sample_id": "private"}).status_code == 404


def test_localized_parchi_stale_confirmation_and_reset(client):
    client.post("/api/reset", json={"session": "worker", "lang": "te"})
    pending = say(client, "ఇరవై అయిదు పీసులు పన్నెండు రూపాయలు")["state"]["dialog"]["pending"]
    stale = confirm(client, "wrong-id")
    assert stale["state"]["dialog"]["pending"] == pending
    assert not stale["already_committed"] and stale["committed_event_id"] is None
    assert stale["reply"]["text_te"] == "ఇప్పుడు తెరపై ఉన్న ప్రశ్న చూడండి."
    added = confirm(client, pending["proposal_id"])
    assert added["heard"] == {"source": "text", "grammar_state": "CONFIRM", "transcript": "అవును"}
    assert added["state"]["rows"][-1]["source"] == "button"
    duplicate = confirm(client, pending["proposal_id"])
    assert duplicate["already_committed"]
    assert duplicate["committed_event_id"] == added["committed_event_id"]
    assert duplicate["reply"]["text_te"] == "ఈ లెక్క ఇదివరకే చేర్చాను."
    say(client, "ఎంత బాకీ")
    compared = client.post("/api/mission/compare-opened", json={"session": "worker", "lang": "hi"}).json()
    assert compared["lang"] == "te" and compared["mission"]["current"] == 4
    proposed = say(client, "గురువారం కోత తప్పు ఇరవై రూపాయలు")["state"]["dialog"]["pending"]
    rejected = confirm(client, proposed["proposal_id"], "no")
    assert rejected["heard"]["transcript"] == "కాదు"
    assert rejected["state"]["dialog"]["pending"] is None
    proposed = say(client, "గురువారం కోత తప్పు ఇరవై రూపాయలు")["state"]["dialog"]["pending"]
    assert confirm(client, proposed["proposal_id"])["state"]["balance_paise"] == 46000

    parchi = client.get("/api/parchi?session=worker").json()
    assert parchi["lang"] == "te"
    assert (parchi["my_balance_paise"], parchi["contractor_balance_paise"]) == (46000, 15000)
    assert parchi["rows"][2]["note"] == "धागा"
    assert parchi["rows"][2]["day_hi"] == "गुरुवार"
    assert parchi["amendments"] == [{
        "row_id": "seed-3", "day_te": "గురువారం", "day_hi": "गुरुवार", "old_paise": 3000, "new_paise": 2000,
    }]
    assert {line["label_te"] for line in parchi["gap"]["lines"]} == {
        "శనివారం, పీసుల కూలి", "గురువారం, దారం కోసం కోత, ₹30 నుంచి ₹20కి",
    }
    hi_parchi = client.get("/api/parchi?session=separate").json()
    assert hi_parchi["lang"] == "hi" and hi_parchi["amendments"] == []
    assert all("day_te" not in row for row in hi_parchi["rows"])
    assert hi_parchi["rows"][0]["note"] is None and hi_parchi["rows"][0]["amended"] is None

    reset = client.post("/api/reset", json={"session": "worker", "lang": "te"}).json()
    assert reset["mission"]["current"] == 1 and reset["balance_paise"] == 15000
    assert reset["gap"]["lines"] == [] and reset["dialog"]["pending"] is None
    assert reset["rows"] == reset["contractor"]["rows"]
    assert [row["id"] for row in reset["rows"]] == ["seed-1", "seed-2", "seed-3"]
    assert get_state(client, "separate")["lang"] == "hi"
