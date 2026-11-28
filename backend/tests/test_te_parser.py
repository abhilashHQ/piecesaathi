import pytest

from app.nlu.parser import Parse, parse


@pytest.mark.parametrize(("text", "intent", "slots"), [
    ("ఎంత బాకీ ఉంది?", "QUERY", {}),
    ("బాకి కోత", "QUERY", {}),
    ("ఎంత గురువారం కోత తప్పు ఇరవై రూపాయలు", "CORRECTION",
     {"day": "thu", "prefer_deduction": True, "new_amount_paise": 2000}),
    ("మార్చాలి", "CORRECTION", {}),
    ("దారానికి తప్పింది", "CORRECTION", {"prefer_deduction": True}),
    ("కట్ తప్పు", "CORRECTION", {}),
    ("కోత ముప్పై రూపాయలు ఇచ్చాను పీసులు వచ్చాయి", "DEDUCTION", {"day": "sat", "amount_paise": 3000}),
    ("కోశారు", "DEDUCTION", {"day": "sat"}),
    ("బుధవారం 50 వచ్చాయి", "PAYMENT", {"day": "wed", "amount_paise": 5000}),
    ("పీసులు మూడు వందల రూపాయలు అందాయి", "PAYMENT", {"day": "sat", "amount_paise": 30000}),
    ("గురువారం రెండు రూపాయలు ఐదు రూపాయలు తీసుకున్నాను", "PAYMENT", {"day": "thu", "amount_paise": 500}),
    ("ఈ రోజు గురువారం ఇరవై ఐదు పీసులు", "DELIVERY", {"day": "sat", "qty": 25}),
    ("గురువారం ఈ రోజు పీసులు", "DELIVERY", {"day": "thu"}),
    ("ఈరోజు ఇరవైఐదు పీస్ పన్నెండు రూపాయలు", "DELIVERY", {"day": "sat", "qty": 25, "rate_paise": 1200}),
    ("ఇరవై అయిదు పీసులు పన్నెండు రూపాయలు", "DELIVERY", {"day": "sat", "qty": 25, "rate_paise": 1200}),
    ("పీసులు ఇరవై ఐదు పన్నెండు రూపాయలు", "DELIVERY", {"day": "sat", "rate_paise": 1200}),
    ("ఇరవైఐదు పీసులు పన్నెండు", "DELIVERY", {"day": "sat", "qty": 25}),
    ("ఇచ్చాను పన్నెండు రూపాయలు", "AMBIGUOUS", {"day": "sat", "number": 12}),
    ("శుక్రవారం ఇచ్చా 2 5", "AMBIGUOUS", {"day": "fri"}),
    ("ఇచ్చాను", "UNKNOWN", {}),
    ("అవును", "UNKNOWN", {}),
    ("వద్దు", "UNKNOWN", {}),
    ("ఎంతమంది పీసు", "UNKNOWN", {}),
])
def test_idle_precedence_and_slots(text, intent, slots):
    assert parse(text, "IDLE", lang="te") == Parse(intent, slots)


@pytest.mark.parametrize(("text", "state", "intent", "slots"), [
    ("అవును కాదు", "CONFIRM", "NO", {}),
    ("సరే", "CONFIRM", "YES", {}),
    ("వద్దు", "CONFIRM", "NO", {}),
    ("ఇరవై", "CONFIRM", "UNKNOWN", {}),
    ("ఈ రోజు సోమవారం", "ASK_DAY", "DAY", {"day": "sat"}),
    ("సోమవారం", "ASK_DAY", "DAY", {"day": "mon"}),
    ("మంగళవారం", "ASK_DAY", "DAY", {"day": "tue"}),
    ("ఆదివారం శనివారం", "ASK_DAY", "DAY", {"day": "sun"}),
    ("రోజు", "ASK_DAY", "UNKNOWN", {}),
    ("కోత డబ్బులు పీసులు", "ASK_TYPE", "DEDUCTION", {}),
    ("పీసులు డబ్బు", "ASK_TYPE", "PAYMENT", {}),
    ("అందుకున్నాను", "ASK_TYPE", "PAYMENT", {}),
    ("పీస్", "ASK_TYPE", "DELIVERY", {}),
    ("ఇరవై అయిదు పీసులు", "ASK_QTY", "NUMBER", {"qty": 25}),
    ("పన్నెండు రూపాయలు", "ASK_RATE", "NUMBER", {"rate_paise": 1200}),
    ("మూడు వందల రూపాయలు", "ASK_AMOUNT", "NUMBER", {"amount_paise": 30000}),
    ("౨౦ రూపాయలు", "ASK_NEW_AMOUNT", "NUMBER", {"new_amount_paise": 2000}),
    ("12 5 రూపాయలు", "ASK_AMOUNT", "UNKNOWN", {}),
    ("12.5", "ASK_RATE", "UNKNOWN", {}),
    ("", "ASK_QTY", "UNKNOWN", {}),
])
def test_state_rules(text, state, intent, slots):
    assert parse(text, state, lang="te") == Parse(intent, slots)
