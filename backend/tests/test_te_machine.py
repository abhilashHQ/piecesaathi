from dataclasses import replace

import pytest

from app.dialog.machine import Action, LedgerView, initial_dialog, step
from app.nlu.parser import parse


VIEW = LedgerView([
    {"id": "seed-1", "type": "delivery", "day": "mon", "amount_paise": 48000},
    {"id": "seed-2", "type": "payment", "day": "wed", "amount_paise": 30000},
    {"id": "seed-3", "type": "deduction", "day": "thu", "amount_paise": 3000},
], 15000, 1, "test-proposal")


def say(dialog, text, view=VIEW):
    return step(dialog, parse(text, dialog.state, lang="te"), view, lang="te")


@pytest.mark.parametrize(("utterances", "states", "expected_te", "expected_en", "expected_proposal"), [
    (("ఈరోజు ఇరవైఐదు పీసులు ఇచ్చాను", "పన్నెండు రూపాయలు"), ("ASK_RATE", "CONFIRM"),
     "శనివారం ఇచ్చిన పీసులు ఇరవై ఐదు. పీసుకు పన్నెండు రూపాయలు. మొత్తం మూడు వందల రూపాయలు. లెక్కలో చేర్చనా?",
     "Saturday, 25 pieces at ₹12 each. Total ₹300. Shall I add it?",
     {"type": "delivery", "day": "sat", "qty": 25, "rate_paise": 1200, "amount_paise": 30000}),
    (("మూడు వందల రూపాయలు వచ్చాయి",), ("CONFIRM",),
     "శనివారం అందిన డబ్బు మూడు వందల రూపాయలు. లెక్కలో చేర్చనా?",
     "Saturday, received ₹300. Shall I add it?",
     {"type": "payment", "day": "sat", "amount_paise": 30000}),
    (("కోత", "ముప్పై రూపాయలు"), ("ASK_AMOUNT", "CONFIRM"),
     "శనివారం, దారం కోసం కోత, ముప్పై రూపాయలు. లెక్కలో చేర్చనా?",
     "Saturday, thread deduction ₹30. Shall I add it?",
     {"type": "deduction", "day": "sat", "amount_paise": 3000, "note": "धागा"}),
    (("కోత తప్పు", "గురువారం", "ఇరవై రూపాయలు"), ("ASK_DAY", "ASK_NEW_AMOUNT", "CONFIRM"),
     "గురువారం లెక్కలో దారం కోసం కోత ముప్పై రూపాయలు అని ఉంది. ఇరవై రూపాయలకు మార్చనా?",
     "Thursday, thread deduction, from ₹30 to ₹20. Shall I change it?",
     {"type": "correction", "day": "thu", "target_id": "seed-3", "old_amount_paise": 3000,
      "new_amount_paise": 2000, "amount_paise": 2000}),
])
def test_readbacks_then_decline(utterances, states, expected_te, expected_en, expected_proposal):
    dialog = initial_dialog("te")
    for utterance, state in zip(utterances, states, strict=True):
        dialog, reply, action = say(dialog, utterance)
        assert dialog.state == state
        assert action is None
    assert dialog.pending == {"proposal_id": "test-proposal", **expected_proposal}
    assert dialog.prompt_te == reply.text_te == expected_te
    assert dialog.prompt_en == reply.text_en == expected_en
    dialog, reply, action = say(dialog, "అవును వద్దు")
    assert dialog == initial_dialog("te")
    assert action == Action("discard")
    assert (reply.text_te, reply.text_en) == ("సరే, లెక్కలో చేర్చలేదు.", "Okay, not added.")


def test_missing_quantity_and_ambiguous_type_preserve_slots():
    dialog, reply, _ = say(initial_dialog("te"), "పీసులు మూడు పన్నెండు రూపాయలు")
    assert (dialog.state, dialog.slots, reply.text_te) == (
        "ASK_QTY", {"day": "sat", "rate_paise": 1200}, "ఎన్ని పీసులు ఇచ్చారు?",
    )
    dialog, _, _ = say(dialog, "ఇరవై అయిదు")
    assert dialog.pending["amount_paise"] == 30000

    dialog, reply, _ = say(initial_dialog("te"), "ముప్పై ఇచ్చాను")
    assert dialog.state == "ASK_TYPE"
    assert reply.text_te == "పీసులు ఇచ్చారా, డబ్బులు వచ్చాయా, లేక కోత పెట్టారా?"
    assert dialog.slots == {"day": "sat", "number": 30}
    typed, _, _ = say(dialog, "డబ్బులు")
    assert typed.pending["amount_paise"] == 3000
    typed, _, _ = say(dialog, "పీసులు")
    assert typed.state == "ASK_RATE"
    assert typed.slots == {"day": "sat", "qty": 30}


def test_retries_keep_draft_and_pending_proposal():
    dialog, reply, _ = say(initial_dialog("te"), "ఈరోజు ఇరవైఐదు పీసులు")
    assert dialog.slots == {"day": "sat", "qty": 25}
    assert (reply.text_te, reply.text_en) == ("పీసుకు ఎంత?", "How much per piece?")
    for opening in (dialog, say(dialog, "పన్నెండు")[0]):
        current = opening
        for count in (1, 2, 3):
            current, reply, action = say(current, "", replace(VIEW, proposal_id="unused-id"))
            assert action is None
            assert current.state == opening.state
            assert current.pending == opening.pending
            assert current.slots == opening.slots
            assert current.retries == count
            assert reply.text_te == opening.prompt_te + (" కింద ఉన్న బటన్లు కూడా వాడొచ్చు." if count >= 2 else "")
            assert reply.text_en == opening.prompt_en + (" You can also press the buttons below." if count >= 2 else "")
            assert reply.text_hi == opening.prompt_hi + (" नीचे बटन भी दबा सकती हैं" if count >= 2 else "")


def test_correction_prefers_deduction_or_latest_row_and_checks_absence():
    other = {"id": "latest", "type": "payment", "day": "thu", "amount_paise": 500}
    view = replace(VIEW, rows=[*VIEW.rows, other])
    preferred, _, _ = say(initial_dialog("te"), "గురువారం దారానికి తప్పు ఇరవై రూపాయలు", view)
    assert preferred.pending["target_id"] == "seed-3"
    latest, _, _ = say(initial_dialog("te"), "గురువారం తప్పు ఒక రూపాయి", view)
    assert latest.pending["target_id"] == "latest"
    assert latest.prompt_te == "గురువారం లెక్కలో అందిన డబ్బు ఐదు రూపాయలు అని ఉంది. ఒక రూపాయికి మార్చనా?"
    fallback, _, _ = say(initial_dialog("te"), "సోమవారం కోత తప్పు ఇరవై", view)
    assert fallback.pending["target_id"] == "seed-1"
    absent, reply, action = say(initial_dialog("te"), "ఆదివారం కోత తప్పు", view)
    assert absent == initial_dialog("te") and action is None
    assert (reply.text_te, reply.text_en) == ("ఆ రోజు లెక్క ఏదీ లేదు.", "There is no entry that day.")


def test_both_commit_verbs_and_balance():
    proposed, _, _ = say(initial_dialog("te"), "ఇరవైఐదు పీసులు పన్నెండు రూపాయలు")
    dialog, reply, action = say(proposed, "అవును")
    assert dialog == initial_dialog("te")
    assert action == Action("commit", proposed.pending)
    assert (reply.text_te, reply.text_en) == (
        "లెక్కలో చేర్చాను. ఇప్పుడు బాకీ నాలుగు వందల యాభై రూపాయలు.", "Added. Balance now ₹450.",
    )
    delivered = replace(VIEW, rows=[*VIEW.rows, proposed.pending], balance_paise=45000)
    _, reply, _ = say(dialog, "ఎంత బాకీ ఉంది", delivered)
    assert (reply.text_te, reply.text_en) == (
        "పీసుల కూలి ఏడు వందల ఎనభై రూపాయలు. అందిన డబ్బు మూడు వందల రూపాయలు. "
        "కోత ముప్పై రూపాయలు. బాకీ నాలుగు వందల యాభై రూపాయలు.",
        "Work ₹780. Received ₹300. Deductions ₹30. Balance ₹450.",
    )
    proposed, _, _ = say(dialog, "గురువారం కోత తప్పు ఇరవై రూపాయలు", delivered)
    dialog, reply, action = say(proposed, "సరే", delivered)
    assert dialog == initial_dialog("te")
    assert action == Action("commit", proposed.pending)
    assert (reply.text_te, reply.text_en) == (
        "లెక్క మార్చాను. ఇప్పుడు బాకీ నాలుగు వందల అరవై రూపాయలు.", "Changed. Balance now ₹460.",
    )


def test_idle_examples_singular_payment_and_out_of_range_readbacks():
    dialog, reply, action = say(initial_dialog("te"), "అవును")
    assert dialog.prompt_te == "మీ లెక్క చెప్పండి." and action is None
    assert (reply.text_te, reply.text_en) == (
        "అర్థం కాలేదు. ఈరోజు ఇరవై ఐదు పీసులు ఇచ్చాను", "I didn't understand. Today I delivered 25 pieces.",
    )
    _, reply, _ = say(dialog, "ఒక రూపాయి వచ్చాయి")
    assert reply.text_te == "శనివారం అందిన డబ్బు ఒక రూపాయి. లెక్కలో చేర్చనా?"
    _, reply, _ = say(dialog, "99999 పీసులు 99999 రూపాయలు")
    assert "మొత్తం 9999800001 రూపాయలు." in reply.text_te
    _, reply, _ = say(dialog, "ఎంత బాకీ", replace(VIEW, balance_paise=-15000))
    assert reply.text_te.endswith("బాకీ -150 రూపాయలు.")
    assert reply.text_en.endswith("Balance ₹-150.")
