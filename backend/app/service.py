import sqlite3
from dataclasses import asdict
from uuid import uuid4

from .dialog.machine import DialogState, LedgerView, render_reply, step
from .ledger import store
from .nlu.lang import Lang, get_pack
from .nlu.parser import Parse, parse
from .voice import samples, stt, tts


def state(session: str, *, reset: bool = False, compare_opened: bool = False, lang: Lang = "hi") -> dict:
    with store.connection() as db, store.transaction(db):
        if reset:
            store.reset(db, session, lang=lang)
        dialog, flags, lang = store.load_session(db, session)
        if compare_opened:
            flags["compare_opened"] = True
            store.save_session(db, session, dialog, flags, lang=lang)
        return store.snapshot(db, session, dialog, flags, lang=lang)[0]


def parchi(session: str) -> dict:
    with store.connection() as db, store.transaction(db):
        dialog, flags, lang = store.load_session(db, session)
        current, amendments = store.snapshot(db, session, dialog, flags, lang=lang)
        return {"session": session, "lang": lang, "generated_at": store.timestamp(), "rows": current["rows"],
                "amendments": amendments, "my_balance_paise": current["balance_paise"],
                "contractor_balance_paise": current["contractor"]["balance_paise"], "gap": current["gap"]}


def _apply(db: sqlite3.Connection, session: str, dialog: DialogState, flags: dict, transcript: str,
           source: str, proposal_id: str | None, heard_dialog: DialogState | None, lang: Lang) -> dict:
    current, _ = store.snapshot(db, session, dialog, flags, lang=lang)
    grammar_state = heard_dialog.state if heard_dialog else dialog.state
    parsed = parse(transcript, grammar_state, lang=lang)
    committed_id = None
    duplicate = False
    stale_button = proposal_id is not None and (dialog.pending or {}).get("proposal_id") != proposal_id
    if stale_button or (heard_dialog is not None and heard_dialog != dialog):
        if stale_button:
            committed_id = store.confirmed_id(db, session, proposal_id)
            duplicate = committed_id is not None
        if duplicate:
            reply = render_reply("already_committed", {}, lang)
        else:
            reply = render_reply("stale", {}, lang)
        parsed = Parse("UNKNOWN")
    else:
        view = LedgerView(current["rows"], current["balance_paise"], current["mission"]["current"], uuid4().hex)
        next_dialog, reply, action = step(dialog, parsed, view, lang=lang)
        if action and action.kind == "commit":
            event_source = "button" if proposal_id is not None else ("text" if source == "text" else "voice")
            committed_id, duplicate = store.commit(db, session, action.proposal, event_source)
        if parsed.intent == "QUERY" and current["mission"]["steps"][0]["done"]:
            flags["asked_balance_after_sat"] = True
        store.save_session(db, session, next_dialog, flags, lang=lang)
        current, _ = store.snapshot(db, session, next_dialog, flags, lang=lang)
    wire_reply = asdict(reply)
    if wire_reply["text_te"] is None:
        del wire_reply["text_te"]
    return {"heard": {"transcript": transcript, "grammar_state": grammar_state, "source": source},
            "parse": asdict(parsed), "reply": wire_reply, "state": current,
            "committed_event_id": committed_id, "already_committed": duplicate}


def turn(session: str, source: str, content: bytes | str, proposal_id: str | None = None) -> dict:
    heard_dialog = None
    with store.connection() as db:
        if source in {"audio", "sample"}:
            # Release the writer lock during recognition while keeping the original dialog check.
            with store.transaction(db):
                heard_dialog, _, audio_lang = store.load_session(db, session)
            audio = samples.sample_wav_path(content, lang=audio_lang).read_bytes() if source == "sample" else content
            transcript = (stt.transcribe(audio, heard_dialog.state) if audio_lang == "hi"
                          else stt.transcribe(audio, heard_dialog.state, lang=audio_lang))
        else:
            transcript = content
        with store.transaction(db):
            dialog, flags, lang = store.load_session(db, session)
            if proposal_id is not None:
                transcript = get_pack(lang).CONFIRM_WORDS[content]
            result = _apply(db, session, dialog, flags, transcript, source, proposal_id, heard_dialog, lang)
    reply = result["reply"]
    key, wav = tts.synthesize(reply["text_hi"]) if lang == "hi" else tts.synthesize(reply["text_te"], lang=lang)
    reply["audio_url"] = f"/api/tts/{key}.wav" if wav else None
    return result
