import io
import shutil
import wave
from concurrent.futures import ThreadPoolExecutor
from importlib.util import find_spec

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.voice import tts


SAMPLE_TEXT = {
    "rate": "పన్నెండు రూపాయలు",
    "yes": "అవును",
    "ask_balance": "ఎంత బాకీ ఉంది",
    "fix": "గురువారం కోత తప్పు",
    "new_amount": "ఇరవై రూపాయలు",
}


def body(response):
    assert response.status_code == 200, response.text
    return response.json()


def confirm(client, session, proposal_id):
    return body(client.post("/api/confirm", json={"session": session, "proposal_id": proposal_id, "answer": "yes"}))


def run_judge_path(client, session, *, quantity=None):
    real_audio = quantity is None
    initial = body(client.post("/api/reset", json={"session": session, "lang": "te"}))
    assert initial["lang"] == "te" and initial["balance_paise"] == 15000
    assert initial["mission"]["current"] == 1
    assert initial["dialog"]["prompt_te"] == "మీ లెక్క చెప్పండి."

    def say(sample_id, state, expected_intent):
        if real_audio:
            utterance = {"sample_id": sample_id}
        else:
            text = quantity if sample_id == "sat_qty" else SAMPLE_TEXT[sample_id]
            utterance = {"text": text}
        turn = body(client.post("/api/turn", data={"session": session, **utterance}))
        assert turn["state"]["lang"] == "te"
        assert turn["heard"]["grammar_state"] == state
        assert turn["parse"]["intent"] == expected_intent, turn["heard"]
        if real_audio:
            assert turn["heard"]["source"] == "sample" and turn["heard"]["transcript"]
            url = turn["reply"]["audio_url"]
            assert url and url.startswith("/api/tts/te-")
            audio = client.get(url)
            assert audio.status_code == 200 and audio.headers["content-type"] == "audio/wav"
            with wave.open(io.BytesIO(audio.content), "rb") as wav:
                assert wav.readframes(1)
        else:
            assert turn["heard"]["source"] == "text" and turn["heard"]["transcript"] == text
            assert turn["reply"]["audio_url"] is None
        return turn

    quantity_turn = say("sat_qty", "IDLE", "DELIVERY")
    assert quantity_turn["parse"]["slots"] == {"day": "sat", "qty": 25}
    assert quantity_turn["state"]["dialog"]["state"] == "ASK_RATE"
    assert quantity_turn["reply"]["text_te"] == "పీసుకు ఎంత?"
    assert quantity_turn["state"]["balance_paise"] == 15000

    rate_turn = say("rate", "ASK_RATE", "NUMBER")
    assert rate_turn["parse"]["slots"] == {"rate_paise": 1200}
    assert rate_turn["state"]["balance_paise"] == 15000
    assert rate_turn["state"]["dialog"]["state"] == "CONFIRM"
    delivery = rate_turn["state"]["dialog"]["pending"]
    assert delivery["amount_paise"] == 30000 and delivery["qty"] == 25
    assert rate_turn["reply"]["text_te"] == (
        "శనివారం ఇచ్చిన పీసులు ఇరవై ఐదు. పీసుకు పన్నెండు రూపాయలు. "
        "మొత్తం మూడు వందల రూపాయలు. లెక్కలో చేర్చనా?"
    )

    added = say("yes", "CONFIRM", "YES")
    assert added["state"]["mission"]["current"] == 2
    assert added["state"]["balance_paise"] == 45000
    assert added["state"]["rows"][-1]["source"] == ("voice" if real_audio else "text")
    assert added["reply"]["text_te"] == "లెక్కలో చేర్చాను. ఇప్పుడు బాకీ నాలుగు వందల యాభై రూపాయలు."
    assert added["reply"]["text_en"] == "Added. Balance now ₹450."

    balance = say("ask_balance", "IDLE", "QUERY")
    assert balance["reply"]["text_en"] == "Work ₹780. Received ₹300. Deductions ₹30. Balance ₹450."
    assert balance["reply"]["text_te"] == (
        "పీసుల కూలి ఏడు వందల ఎనభై రూపాయలు. అందిన డబ్బు మూడు వందల రూపాయలు. "
        "కోత ముప్పై రూపాయలు. బాకీ నాలుగు వందల యాభై రూపాయలు."
    )
    assert balance["state"]["mission"]["current"] == 3
    compared = body(client.post("/api/mission/compare-opened", json={"session": session}))
    assert compared["mission"]["current"] == 4
    assert compared["contractor"]["balance_paise"] == 15000
    assert compared["gap"]["total_paise"] == 30000

    fixed = say("fix", "IDLE", "CORRECTION")
    assert fixed["parse"]["slots"] == {"day": "thu", "prefer_deduction": True}
    assert fixed["state"]["dialog"]["state"] == "ASK_NEW_AMOUNT"
    amount = say("new_amount", "ASK_NEW_AMOUNT", "NUMBER")
    assert amount["parse"]["slots"] == {"new_amount_paise": 2000}
    assert amount["state"]["balance_paise"] == 45000
    assert amount["state"]["dialog"]["state"] == "CONFIRM"
    correction = amount["state"]["dialog"]["pending"]
    assert correction["target_id"] == "seed-3" and correction["old_amount_paise"] == 3000
    assert correction["proposal_id"] != delivery["proposal_id"]
    assert amount["reply"]["text_te"] == "గురువారం లెక్కలో దారం కోసం కోత ముప్పై రూపాయలు అని ఉంది. ఇరవై రూపాయలకు మార్చనా?"

    changed = say("yes", "CONFIRM", "YES") if real_audio else confirm(client, session, correction["proposal_id"])
    assert changed["heard"] == {
        "source": "sample" if real_audio else "text", "grammar_state": "CONFIRM",
        "transcript": changed["heard"]["transcript"] if real_audio else "అవును",
    }
    assert changed["reply"]["text_te"] == "లెక్క మార్చాను. ఇప్పుడు బాకీ నాలుగు వందల అరవై రూపాయలు."
    assert changed["reply"]["text_en"] == "Changed. Balance now ₹460."
    final = changed["state"]
    assert final["mission"]["current"] == 5
    assert all(step["done"] for step in final["mission"]["steps"])
    assert final["balance_paise"] == 46000 and final["contractor"] == initial["contractor"]
    assert final["gap"]["total_paise"] == 31000
    assert [(line["kind"], line["amount_paise"]) for line in final["gap"]["lines"]] == [
        ("amended", 1000), ("missing", 30000),
    ]
    replay = confirm(client, session, correction["proposal_id"])
    assert replay["already_committed"] and replay["committed_event_id"] == changed["committed_event_id"]
    assert replay["state"] == final

    parchi = body(client.get("/api/parchi", params={"session": session}))
    assert parchi["lang"] == "te" and parchi["gap"] == final["gap"]
    assert (parchi["my_balance_paise"], parchi["contractor_balance_paise"]) == (46000, 15000)
    assert parchi["amendments"] == [{
        "row_id": "seed-3", "day_hi": "गुरुवार", "day_te": "గురువారం", "old_paise": 3000, "new_paise": 2000,
    }]
    return final


def test_telugu_text_demos_and_concurrent_hindi_session(monkeypatch, tmp_path):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.setattr(tts, "synthesize", lambda text, *, lang="hi": ("", b""))
    client = TestClient(create_app())

    def run_hindi():
        turn = body(client.post("/api/turn", data={"session": "hindi", "text": "आज पच्चीस पीस दिए"}))
        assert turn["state"]["lang"] == "hi" and "text_te" not in turn["reply"]
        return turn["state"]

    with ThreadPoolExecutor() as pool:
        fused = pool.submit(run_judge_path, client, "fused", quantity="ఈరోజు ఇరవైఐదు పీసులు ఇచ్చాను")
        split = pool.submit(run_judge_path, client, "split", quantity="ఈ రోజు ఇరవై అయిదు పీసులు ఇచ్చాను")
        hindi = pool.submit(run_hindi)
        assert fused.result()["rows"][-1]["id"] != split.result()["rows"][-1]["id"]
        assert hindi.result()["dialog"]["state"] == "ASK_RATE"
    assert body(client.get("/api/state?session=hindi")) == hindi.result()
    assert hindi.result()["balance_paise"] == 15000


@pytest.mark.skipif(find_spec("vosk") is None or shutil.which("ffmpeg") is None, reason="requires Vosk and FFmpeg")
def test_telugu_real_bundled_audio(monkeypatch, tmp_path):
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    with TestClient(create_app()) as client:
        health = body(client.get("/api/health?lang=te"))
        assert (health["stt"], health["tts"]) == ("ready", "ready")
        body(client.post("/api/reset", json={"session": "audio", "lang": "te"}))
        clips = body(client.get("/api/samples?session=audio"))
        assert [clip["id"] for clip in clips] == ["sat_qty", "rate", "yes", "ask_balance", "fix", "new_amount"]
        for clip in clips:
            audio = client.get(clip["url"])
            assert audio.status_code == 200
            with wave.open(io.BytesIO(audio.content), "rb") as wav:
                assert wav.getnchannels() == 1 and wav.getframerate() == 22050 and wav.readframes(1)
        run_judge_path(client, "audio")
        hi_state = body(client.get("/api/state?session=independent-hi"))
        assert hi_state["lang"] == "hi" and hi_state["balance_paise"] == 15000
