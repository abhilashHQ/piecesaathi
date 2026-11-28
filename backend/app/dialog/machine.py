from dataclasses import dataclass, field, replace

from ..nlu.lang import Lang, Parse, Slots, hi, te

DAY_EN = dict(zip(hi.DAY_NAMES, "Monday Tuesday Wednesday Thursday Friday Saturday Sunday".split()))
ENTRY_NAMES = {
    "delivery": (hi.ENTRY_NAMES["delivery"], "piecework earnings"),
    "payment": (hi.ENTRY_NAMES["payment"], "payment"),
    "deduction": (hi.ENTRY_NAMES["deduction"], "thread deduction"),
}


@dataclass(frozen=True)
class Reply:
    text_hi: str
    text_en: str
    text_te: str | None = None


EN_TEMPLATES = {
    "idle": "Tell me your entry.",
    "delivery": "{day}, {qty} pieces at ₹{rate} each. Total ₹{amount}. Shall I add it?",
    "payment": "{day}, received ₹{amount}. Shall I add it?",
    "deduction": "{day}, thread deduction ₹{amount}. Shall I add it?",
    "correction": "{day}, {entry}, from ₹{old} to ₹{new}. Shall I change it?",
    "ASK_QTY": "How many pieces?",
    "ASK_RATE": "How much per piece?",
    "ASK_AMOUNT": "How many rupees?",
    "ASK_TYPE": "Pieces delivered, money received, or a deduction?",
    "ASK_DAY": "Which day?",
    "ASK_NEW_AMOUNT": "What is the correct amount?",
    "added": "Added. Balance now ₹{balance}.",
    "changed": "Changed. Balance now ₹{balance}.",
    "discarded": "Okay, not added.",
    "balance": "Work ₹{work}. Received ₹{received}. Deductions ₹{deducted}. Balance ₹{balance}.",
    "no_entry": "there is no entry that day",
    "unknown": "I didn't understand. {example}",
    "retry_hint": "you can also press the buttons below",
    "already_committed": "This entry was already recorded.",
    "stale": "Please check the current prompt.",
    "example_1": "Today I delivered 25 pieces",
    "example_2": "How much is due?",
    "example_3": "Open the two registers to compare them",
    "example_4": "Thursday's deduction is wrong",
    "example_5": "How much is due?",
}
TE_EN_OVERRIDES = {
    "no_entry": "There is no entry that day.",
    "retry_hint": "You can also press the buttons below.",
    "example_1": "Today I delivered 25 pieces.",
    "example_3": "Open the two registers to compare them.",
    "example_4": "Thursday's deduction is wrong.",
}
MONEY_SLOTS = {"rate", "amount", "old", "new", "work", "received", "deducted", "balance"}


@dataclass
class DialogState:
    state: str = "IDLE"
    prompt_hi: str = hi.TEMPLATES["idle"]
    prompt_en: str = EN_TEMPLATES["idle"]
    pending: dict | None = None
    retries: int = 0
    intent: str = ""
    slots: Slots = field(default_factory=dict)
    prompt_te: str | None = None


@dataclass
class LedgerView:
    rows: list[dict]
    balance_paise: int
    current_mission: int
    proposal_id: str


@dataclass(frozen=True)
class Action:
    kind: str
    proposal: dict | None = None


Transition = tuple[DialogState, Reply, Action | None]


def signed_amount(kind: str, amount: int) -> int:
    return amount if kind == "delivery" else -amount


def render_reply(key: str, slots: dict, lang: Lang = "hi") -> Reply:
    hi_slots, en_slots, te_slots = slots.copy(), slots.copy(), slots.copy()
    if "day" in slots:
        day = slots["day"]
        hi_slots["day"], en_slots["day"] = hi.DAY_NAMES[day], DAY_EN[day]
        if lang == "te":
            te_slots["day"] = te.DAY_NAMES[day]
    if "entry" in slots:
        kind = slots["entry"]
        hi_slots["entry"], en_slots["entry"] = ENTRY_NAMES[kind]
        if lang == "te":
            te_slots["entry"] = te.ENTRY_NAMES[kind]
    if "example" in slots:
        example = render_reply(slots["example"], {}, lang)
        hi_slots["example"], en_slots["example"], te_slots["example"] = (
            example.text_hi, example.text_en, example.text_te,
        )
    if "qty" in slots:
        hi_slots["qty"] = hi.spoken(slots["qty"])
        if lang == "te":
            te_slots["qty"] = te.spoken(slots["qty"])
    for name in MONEY_SLOTS & slots.keys():
        hi_slots[name] = hi.spoken(slots[name])
        if lang == "te":
            te_slots[name] = te.money(slots[name])
    text_hi = hi.TEMPLATES[key].format(**hi_slots)
    if lang == "hi":
        return Reply(text_hi, EN_TEMPLATES[key].format(**en_slots))

    te_key = key
    if key == "correction":
        te_slots["new_change_to"] = te.money(slots["new"], change_to=True)
    elif key == "payment" and slots["amount"] == 1:
        te_key = "payment_singular"
    elif key == "balance" and slots["balance"] < 0:
        te_key = "balance_negative"
    return Reply(text_hi, TE_EN_OVERRIDES.get(key, EN_TEMPLATES[key]).format(**en_slots),
                 te.TEMPLATES[te_key].format(**te_slots))


def initial_dialog(lang: Lang = "hi") -> DialogState:
    prompt = render_reply("idle", {}, lang)
    return DialogState(prompt_hi=prompt.text_hi, prompt_en=prompt.text_en, prompt_te=prompt.text_te)


def _readback(proposal: dict, target_type: str, lang: Lang) -> Reply:
    kind = proposal["type"]
    amount = proposal["amount_paise"] // 100
    slots = {"day": proposal["day"], "amount": amount}
    if kind == "delivery":
        slots.update(qty=proposal["qty"], rate=proposal["rate_paise"] // 100)
    elif kind == "correction":
        slots.update(entry=target_type, old=proposal["old_amount_paise"] // 100, new=amount)
    return render_reply(kind, slots, lang)


def _ask(state: str, intent: str, slots: Slots, lang: Lang) -> Transition:
    prompt = render_reply(state, {}, lang)
    return DialogState(state, prompt.text_hi, prompt.text_en, intent=intent, slots=slots,
                       prompt_te=prompt.text_te), prompt, None


def _advance(intent: str, slots: Slots, view: LedgerView, lang: Lang) -> Transition:
    if intent == "AMBIGUOUS":
        return _ask("ASK_TYPE", intent, slots, lang)
    day = slots.get("day")
    if not day:
        return _ask("ASK_DAY", intent, slots, lang)
    proposal = {"proposal_id": view.proposal_id, "type": intent.lower(), "day": day}
    target_type = ""
    if intent == "CORRECTION":
        candidates = [row for row in view.rows if row["day"] == day]
        if not candidates:
            return initial_dialog(lang), render_reply("no_entry", {}, lang), None
        if slots.get("prefer_deduction"):
            candidates = [row for row in candidates if row["type"] == "deduction"] or candidates
        target = candidates[-1]
        target_type = target["type"]
        if "new_amount_paise" not in slots:
            return _ask("ASK_NEW_AMOUNT", intent, slots, lang)
        amount = slots["new_amount_paise"]
        proposal.update(target_id=target["id"], old_amount_paise=target["amount_paise"],
                        new_amount_paise=amount, amount_paise=amount)
    elif intent == "DELIVERY":
        if "qty" not in slots:
            return _ask("ASK_QTY", intent, slots, lang)
        if "rate_paise" not in slots:
            return _ask("ASK_RATE", intent, slots, lang)
        qty, rate = slots["qty"], slots["rate_paise"]
        proposal.update(qty=qty, rate_paise=rate, amount_paise=qty * rate)
    else:
        if "amount_paise" not in slots:
            return _ask("ASK_AMOUNT", intent, slots, lang)
        proposal["amount_paise"] = slots["amount_paise"]
        if intent == "DEDUCTION":
            proposal["note"] = "धागा"
    reply = _readback(proposal, target_type, lang)
    return DialogState("CONFIRM", reply.text_hi, reply.text_en, pending=proposal, prompt_te=reply.text_te), reply, None


def _retry(state: DialogState, lang: Lang) -> Transition:
    retries = state.retries + 1
    hint = render_reply("retry_hint", {}, lang)

    def with_hint(prompt: str, text: str) -> str:
        suffix = " " + text
        return prompt.removesuffix(suffix) + (suffix if retries >= 2 else "")

    hi_prompt = with_hint(state.prompt_hi, hint.text_hi)
    en_prompt = with_hint(state.prompt_en, hint.text_en)
    te_prompt = with_hint(state.prompt_te, hint.text_te) if state.prompt_te and hint.text_te else None
    return replace(state, retries=retries, prompt_hi=hi_prompt, prompt_en=en_prompt, prompt_te=te_prompt), (
        Reply(hi_prompt, en_prompt, te_prompt)
    ), None


def _balance_reply(view: LedgerView, lang: Lang) -> Reply:
    totals = dict.fromkeys(ENTRY_NAMES, 0)
    for row in view.rows:
        totals[row["type"]] += row["amount_paise"] // 100
    return render_reply("balance", {
        "work": totals["delivery"], "received": totals["payment"], "deducted": totals["deduction"],
        "balance": view.balance_paise // 100,
    }, lang)


def step(state: DialogState, parse: Parse, ledger_view: LedgerView, *, lang: Lang = "hi") -> Transition:
    if state.state == "IDLE":
        if parse.intent == "QUERY":
            return initial_dialog(lang), _balance_reply(ledger_view, lang), None
        if parse.intent == "UNKNOWN":
            reply = render_reply("unknown", {"example": f"example_{ledger_view.current_mission}"}, lang)
            return initial_dialog(lang), reply, None
        return _advance(parse.intent, parse.slots.copy(), ledger_view, lang)

    if state.state == "CONFIRM":
        proposal = state.pending
        if parse.intent == "NO":
            return initial_dialog(lang), render_reply("discarded", {}, lang), Action("discard")
        if parse.intent != "YES" or proposal is None:
            return _retry(state, lang)
        kind = proposal["type"]
        reply_key = "added"
        delta = signed_amount(kind, proposal["amount_paise"])
        if kind == "correction":
            target = next(row for row in ledger_view.rows if row["id"] == proposal["target_id"])
            delta = signed_amount(target["type"], proposal["new_amount_paise"] - target["amount_paise"])
            reply_key = "changed"
        balance = (ledger_view.balance_paise + delta) // 100
        reply = render_reply(reply_key, {"balance": balance}, lang)
        return initial_dialog(lang), reply, Action("commit", proposal)

    if state.state == "ASK_TYPE" and parse.intent in {"DELIVERY", "PAYMENT", "DEDUCTION"}:
        slots = state.slots.copy()
        number = slots.pop("number", None)
        if number is not None:
            if parse.intent == "DELIVERY":
                slots["qty"] = number
            else:
                slots["amount_paise"] = number * 100
        return _advance(parse.intent, slots, ledger_view, lang)
    if parse.intent in {"NUMBER", "DAY"}:
        return _advance(state.intent, state.slots | parse.slots, ledger_view, lang)
    return _retry(state, lang)
