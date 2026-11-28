import json
import sqlite3
from collections.abc import Iterator
from contextlib import closing, contextmanager
from dataclasses import asdict
from datetime import datetime, timezone
from threading import Lock
from uuid import uuid4

from ..config import data_dir
from ..dialog.machine import DAY_EN, ENTRY_NAMES, DialogState, initial_dialog, signed_amount
from ..nlu.lang import Lang, te
from ..nlu.parser import DAY_NAMES
from .seed import SEED_EVENTS

STEPS = ("record_saturday", "ask_balance", "find_difference", "fix_mistake")
_schema_lock = Lock()
LANG_COLUMN = "lang TEXT NOT NULL DEFAULT 'hi' CHECK (lang IN ('hi', 'te'))"
SCHEMA = f"""
CREATE TABLE IF NOT EXISTS sessions (
    session TEXT PRIMARY KEY, dialog_json TEXT NOT NULL, flags_json TEXT NOT NULL, {LANG_COLUMN}
);
CREATE TABLE IF NOT EXISTS events (
    id TEXT PRIMARY KEY, session TEXT, seq INTEGER NOT NULL,
    type TEXT NOT NULL CHECK(type IN ('delivery','payment','deduction','correction')),
    day TEXT NOT NULL, qty INTEGER, rate_paise INTEGER, amount_paise INTEGER NOT NULL, note TEXT,
    target_id TEXT, old_amount_paise INTEGER, new_amount_paise INTEGER,
    confirmation_id TEXT UNIQUE, source TEXT NOT NULL CHECK(source IN ('seed','voice','button','text')),
    created_at TEXT NOT NULL, UNIQUE(session, seq),
    CHECK ((session IS NULL) = (source = 'seed'))
);
"""


def timestamp() -> str:
    return datetime.now(timezone.utc).isoformat()


@contextmanager
def connection() -> Iterator[sqlite3.Connection]:
    directory = data_dir()
    directory.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(directory / "piecesaathi.db", timeout=30)) as db:
        db.row_factory = sqlite3.Row
        # Simultaneous journal-mode upgrades on a new file can bypass SQLite's busy timeout.
        with _schema_lock, db:
            db.execute("PRAGMA journal_mode=WAL")
            db.executescript("BEGIN IMMEDIATE;\n" + SCHEMA)
            if not any(column["name"] == "lang" for column in db.execute("PRAGMA table_info(sessions)")):
                db.execute(f"ALTER TABLE sessions ADD COLUMN {LANG_COLUMN}")
        yield db


@contextmanager
def transaction(db: sqlite3.Connection) -> Iterator[None]:
    with db:
        db.execute("BEGIN IMMEDIATE")
        yield


def load_session(db: sqlite3.Connection, session: str) -> tuple[DialogState, dict, Lang]:
    record = db.execute("SELECT * FROM sessions WHERE session = ?", (session,)).fetchone()
    if record:
        return DialogState(**json.loads(record["dialog_json"])), json.loads(record["flags_json"]), record["lang"]
    dialog, flags = _initialize_session(db, session, "hi")
    return dialog, flags, "hi"


def _initialize_session(db: sqlite3.Connection, session: str, lang: Lang) -> tuple[DialogState, dict]:
    # NULL owns the immutable seed week. Its public primary keys are the same in every session.
    db.executemany("""
        INSERT INTO events (id, seq, type, day, qty, rate_paise, amount_paise, note, source, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'seed', ?) ON CONFLICT(id) DO NOTHING
    """, [(*event, timestamp()) for event in SEED_EVENTS])
    dialog = initial_dialog(lang)
    flags = {"asked_balance_after_sat": False, "compare_opened": False}
    save_session(db, session, dialog, flags, lang=lang)
    return dialog, flags


def save_session(db: sqlite3.Connection, session: str, dialog: DialogState, flags: dict, *, lang: Lang) -> None:
    db.execute("""
        INSERT INTO sessions (session, dialog_json, flags_json, lang) VALUES (?, ?, ?, ?)
        ON CONFLICT(session) DO UPDATE SET
        dialog_json = excluded.dialog_json, flags_json = excluded.flags_json, lang = excluded.lang
    """, (session, json.dumps(asdict(dialog), ensure_ascii=False), json.dumps(flags), lang))


def reset(db: sqlite3.Connection, session: str, *, lang: Lang = "hi") -> None:
    db.execute("DELETE FROM events WHERE session = ?", (session,))
    _initialize_session(db, session, lang)


def confirmed_id(db: sqlite3.Connection, session: str, proposal_id: str) -> str | None:
    row = db.execute("SELECT id FROM events WHERE session = ? AND confirmation_id = ?",
                     (session, proposal_id)).fetchone()
    return row["id"] if row else None


def commit(db: sqlite3.Connection, session: str, proposal: dict, source: str) -> tuple[str, bool]:
    event_id = uuid4().hex
    result = db.execute("""
        INSERT INTO events (id, session, seq, type, day, qty, rate_paise, amount_paise, note,
                            target_id, old_amount_paise, new_amount_paise, confirmation_id, source, created_at)
        VALUES (?, ?, (SELECT COALESCE(MAX(seq), 3) + 1 FROM events WHERE session = ?),
                ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(confirmation_id) DO NOTHING
    """, (event_id, session, session, proposal["type"], proposal["day"], proposal.get("qty"),
          proposal.get("rate_paise"), proposal["amount_paise"], proposal.get("note"),
          proposal.get("target_id"), proposal.get("old_amount_paise"), proposal.get("new_amount_paise"),
          proposal["proposal_id"], source, timestamp()))
    if result.rowcount:
        return event_id, False
    existing = confirmed_id(db, session, proposal["proposal_id"])
    if existing is None:
        raise ValueError("Confirmation belongs to another session")
    return existing, True


def snapshot(db: sqlite3.Connection, session: str, dialog: DialogState, flags: dict, *,
             lang: Lang = "hi") -> tuple[dict, list[dict]]:
    events = db.execute("SELECT * FROM events WHERE session IS NULL OR session = ? ORDER BY seq", (session,))
    rows = {}
    contractor = {}
    amendments = []
    for event in events:
        if event["type"] == "correction":
            row = rows[event["target_id"]]
            change = {"old_paise": event["old_amount_paise"], "new_paise": event["new_amount_paise"]}
            row.update(amount_paise=change["new_paise"], amended=change)
            dated_change = {"row_id": row["id"], "day_hi": row["day_hi"], **change}
            if lang == "te":
                dated_change["day_te"] = row["day_te"]
            amendments.append(dated_change)
        else:
            row = {key: event[key] for key in
                   ("id", "type", "day", "qty", "rate_paise", "amount_paise", "note", "source")}
            row.update(day_hi=DAY_NAMES[event["day"]], only_mine=event["source"] != "seed", amended=None)
            if lang == "te":
                row["day_te"] = te.DAY_NAMES[row["day"]]
            rows[row["id"]] = row
            if not row["only_mine"]:
                contractor[row["id"]] = row.copy()

    lines = []
    balance = contractor_balance = 0
    saturday = False
    for row in rows.values():
        row_id, kind, amount = row["id"], row["type"], row["amount_paise"]
        balance += signed_amount(kind, amount)
        label_hi, label_en = ENTRY_NAMES[kind]
        if row["only_mine"]:
            gap_kind = "missing"
            difference = amount
            saturday |= kind == "delivery" and row["day"] == "sat"
        else:
            baseline = contractor[row_id]["amount_paise"]
            contractor_balance += signed_amount(kind, baseline)
            difference = amount - baseline
            if difference == 0:
                continue
            gap_kind = "amended"
            label_hi += f", {baseline // 100} से {amount // 100} रुपये"
            label_en += f", ₹{baseline // 100} to ₹{amount // 100}"
        line = {"kind": gap_kind, "row_id": row_id, "label_hi": f"{row['day_hi']}, {label_hi}",
                      "label_en": f"{DAY_EN[row['day']]}, {label_en}", "amount_paise": signed_amount(kind, difference)}
        if lang == "te":
            label_te = f"{row['day_te']}, {te.ENTRY_NAMES[kind]}"
            if gap_kind == "amended":
                label_te += f", ₹{baseline // 100} నుంచి ₹{amount // 100}కి"
            line["label_te"] = label_te
        lines.append(line)

    asked = flags["asked_balance_after_sat"]
    done = [saturday, asked, asked and flags["compare_opened"], bool(amendments)]
    state = {
        "session": session, "lang": lang, "rows": list(rows.values()), "balance_paise": balance,
        "contractor": {"rows": list(contractor.values()), "balance_paise": contractor_balance},
        "gap": {"total_paise": balance - contractor_balance, "lines": lines},
        "dialog": {key: getattr(dialog, key) for key in ("state", "prompt_hi", "prompt_en", "pending", "retries")},
        "mission": {"current": next((i for i, value in enumerate(done, 1) if not value), 5),
                    "steps": [{"id": name, "done": value} for name, value in zip(STEPS, done)]},
    }
    if lang == "te":
        state["dialog"]["prompt_te"] = dialog.prompt_te
    return state, amendments
