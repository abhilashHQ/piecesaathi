import pytest

from app.nlu.parser import Parse, parse


@pytest.mark.parametrize("text,intent,slots", [
    ("कितना बाकी है", "QUERY", {}),
    ("बाकी", "QUERY", {}),
    ("कितना पीस दिए", "QUERY", {}),
    ("गुरुवार की कटौती गलत है", "CORRECTION", {"day": "thu", "prefer_deduction": True}),
    ("सोमवार गलत है", "CORRECTION", {"day": "mon"}),
    ("बाकी ठीक करो आज २० रूपये", "CORRECTION", {"day": "sat", "new_amount_paise": 2000}),
    ("धागे के तीस रुपये दिए", "DEDUCTION", {"day": "sat", "amount_paise": 3000}),
    ("बुधवार पांच कटे", "DEDUCTION", {"day": "wed", "amount_paise": 500}),
    ("तीन सौ रुपये मिले", "PAYMENT", {"day": "sat", "amount_paise": 30000}),
    ("  शुक्रवार   पाँच मिले। ", "PAYMENT", {"day": "fri", "amount_paise": 500}),
    ("पच्चीस पीस दिए बारह रुपये पीस", "DELIVERY", {"day": "sat", "qty": 25, "rate_paise": 1200}),
    ("चालीस पीस दिए", "DELIVERY", {"day": "sat", "qty": 40}),
    ("सोमवार पीस बारह रुपये २ दिए", "DELIVERY", {"day": "mon", "rate_paise": 1200}),
    ("पीस", "DELIVERY", {"day": "sat"}),
    ("दस दिए", "AMBIGUOUS", {"day": "sat", "number": 10}),
    ("रविवार २५ रुपये दिए", "AMBIGUOUS", {"day": "sun", "number": 25}),
    ("पच्चीस", "UNKNOWN", {}),
    ("दिए", "UNKNOWN", {}),
])
def test_idle_intent_precedence_and_slots(text, intent, slots):
    assert parse(text, "IDLE") == Parse(intent, slots)


@pytest.mark.parametrize("text,state,intent,slots", [
    ("पच्चीस", "ASK_QTY", "NUMBER", {"qty": 25}),
    ("बारह रुपये", "ASK_RATE", "NUMBER", {"rate_paise": 1200}),
    ("रुपये", "ASK_RATE", "UNKNOWN", {}),
    ("रूपये", "ASK_RATE", "UNKNOWN", {}),
    ("बीस रूपये", "ASK_NEW_AMOUNT", "NUMBER", {"new_amount_paise": 2000}),
    ("दो हज़ार पाँच सौ", "ASK_AMOUNT", "NUMBER", {"amount_paise": 250000}),
    ("आज", "ASK_DAY", "DAY", {"day": "sat"}),
    ("हां", "CONFIRM", "YES", {}),
    ("हाँ हाँ", "CONFIRM", "YES", {}),
    ("हां हां", "CONFIRM", "YES", {}),
    ("हाँ नहीं", "CONFIRM", "NO", {}),
    ("नहीं", "CONFIRM", "NO", {}),
    ("नहीं नहीं", "CONFIRM", "NO", {}),
])
def test_state_grammar(text, state, intent, slots):
    assert parse(text, state) == Parse(intent, slots)


@pytest.mark.parametrize("state", [
    "IDLE", "ASK_QTY", "ASK_RATE", "ASK_AMOUNT", "ASK_TYPE", "ASK_DAY", "ASK_NEW_AMOUNT", "CONFIRM",
])
def test_silence(state):
    assert parse("", state) == Parse("UNKNOWN")
