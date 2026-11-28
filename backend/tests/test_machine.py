import json
from dataclasses import asdict

import pytest

from app.dialog.machine import DialogState, LedgerView, step
from app.nlu.parser import parse


VIEW = LedgerView([
    {"id": "seed-1", "day": "mon", "type": "delivery", "amount_paise": 48000},
    {"id": "seed-2", "day": "wed", "type": "payment", "amount_paise": 30000},
    {"id": "seed-3", "day": "thu", "type": "deduction", "amount_paise": 3000},
], 15000, 1, "a" * 32)


def say(state, text, view=VIEW):
    return step(state, parse(text, state.state), view)


@pytest.mark.parametrize("utterances,states,expected_hi,expected_en", [
    (["पच्चीस पीस दिए", "बारह रुपये"], ["ASK_RATE", "CONFIRM"],
     "शनिवार, पच्चीस पीस, बारह रुपये हर पीस। कुल तीन सौ रुपये। जोड़ दूँ?",
     "Saturday, 25 pieces at ₹12 each. Total ₹300. Shall I add it?"),
    (["मिले", "तीन सौ"], ["ASK_AMOUNT", "CONFIRM"], "शनिवार, तीन सौ रुपये मिले। जोड़ दूँ?",
     "Saturday, received ₹300. Shall I add it?"),
    (["तीस दिए", "कटौती"], ["ASK_TYPE", "CONFIRM"], "शनिवार, धागे की कटौती, तीस रुपये। जोड़ दूँ?",
     "Saturday, thread deduction ₹30. Shall I add it?"),
    (["कटौती गलत है", "गुरुवार", "बीस रूपये"], ["ASK_DAY", "ASK_NEW_AMOUNT", "CONFIRM"],
     "गुरुवार, धागे की कटौती, तीस रुपये से बीस रुपये। बदल दूँ?",
     "Thursday, thread deduction, from ₹30 to ₹20. Shall I change it?"),
])
def test_readbacks_then_discard(utterances, states, expected_hi, expected_en):
    dialog = DialogState()
    for text, expected in zip(utterances, states):
        dialog, reply, action = say(dialog, text)
        assert action is None and dialog.state == expected
        assert DialogState(**json.loads(json.dumps(asdict(dialog)))) == dialog
    assert (reply.text_hi, reply.text_en) == (expected_hi, expected_en)
    dialog, reply, action = say(dialog, "नहीं")
    assert dialog == DialogState() and action.kind == "discard"
    assert (reply.text_hi, reply.text_en) == ("ठीक है, नहीं जोड़ा।", "Okay, not added.")


@pytest.mark.parametrize("start,answers,result", [
    ("दस दिए", ["पीस", "बारह"], {"qty": 10, "rate_paise": 1200, "type": "delivery"}),
    ("दस दिए", ["पैसे"], {"amount_paise": 1000, "type": "payment"}),
    ("पीस", ["पच्चीस", "बारह"], {"qty": 25, "rate_paise": 1200}),
    ("पीस बारह रुपये २ दिए", ["पच्चीस"], {"qty": 25, "rate_paise": 1200}),
    ("बीस रुपये गलत", ["गुरुवार"], {"old_amount_paise": 3000, "new_amount_paise": 2000}),
])
def test_fill_missing_slots_and_confirm(start, answers, result):
    dialog = DialogState()
    for text in [start, *answers]:
        dialog, _, action = say(dialog, text)
        assert action is None
    assert dialog.state == "CONFIRM" and result.items() <= dialog.pending.items()
    final, _, action = say(dialog, "हां")
    assert final.state == "IDLE" and action.kind == "commit" and action.proposal == dialog.pending


@pytest.mark.parametrize("opening", [
    "पीस", "पच्चीस पीस", "मिले", "दस दिए", "गलत", "गुरुवार गलत", "बीस मिले",
])
def test_retries_keep_draft_and_proposal(opening):
    initial, question, _ = say(DialogState(), opening)
    dialog = initial
    for count in range(1, 4):
        dialog, reply, action = say(dialog, "")
        assert dialog.state == initial.state and dialog.retries == count
        assert dialog.pending == initial.pending and dialog.slots == initial.slots and action is None
        suffix = " नीचे बटन भी दबा सकती हैं" if count >= 2 else ""
        assert reply.text_hi == question.text_hi + suffix
        assert ("you can also press the buttons below" in reply.text_en) == (count >= 2)


def test_partial_recognitions_and_wrong_day():
    idle = DialogState()
    unknown, reply, action = say(idle, "पच्चीस")
    assert unknown == idle and action is None and "आज पच्चीस पीस दिए" in reply.text_hi
    rate, _, _ = say(idle, "पच्चीस पीस दिए")
    retry, reply, action = say(rate, "रूपये")
    assert retry.state == "ASK_RATE" and action is None and reply.text_hi == "एक पीस का कितना?"
    _, reply, action = say(idle, "बाकी")
    assert reply.text_en == "Work ₹480. Received ₹300. Deductions ₹30. Balance ₹150." and action is None
    correction, _, _ = say(idle, "सोमवार गलत है")
    assert correction.state == "ASK_NEW_AMOUNT"
    confirm, reply, action = say(correction, "बीस रूपये")
    assert confirm.pending["target_id"] == "seed-1" and action is None
    assert reply.text_hi.startswith("सोमवार,") and "₹480 to ₹20" in reply.text_en
    _, reply, action = say(confirm, "हां")
    assert action.kind == "commit" and reply.text_en == "Changed. Balance now ₹-310."


def test_absent_and_preferred_day_target():
    dialog, reply, action = say(DialogState(), "मंगलवार गलत")
    assert dialog.state == "IDLE" and reply.text_hi == "उस दिन कोई हिसाब नहीं है" and action is None
    view = LedgerView([*VIEW.rows, {"id": "new", "day": "thu", "type": "payment", "amount_paise": 500}],
                      14500, 1, "a" * 32)
    for text, target in [("गुरुवार की कटौती गलत बीस", "seed-3"), ("गुरुवार गलत बीस", "new")]:
        dialog, _, _ = say(DialogState(), text, view)
        assert dialog.pending["target_id"] == target


def test_large_work_total_has_readback():
    dialog, reply, _ = say(DialogState(), "10000 पीस 100 रुपये")
    assert dialog.pending["amount_paise"] == 100000000
    assert "दस लाख रुपये" in reply.text_hi
