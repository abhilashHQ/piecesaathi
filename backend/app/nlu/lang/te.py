import unicodedata

from . import Parse, Slots, Span

_UNITS = "సున్నా ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది".split()
_TEENS = "పది పదకొండు పన్నెండు పదమూడు పద్నాలుగు పదిహేను పదహారు పదిహేడు పద్దెనిమిది పంతొమ్మిది".split()
_TENS = dict(zip(range(20, 100, 10), "ఇరవై ముప్పై నలభై యాభై అరవై డెబ్బై ఎనభై తొంభై".split()))
_UNIT_FORMS = {word: number for number, word in enumerate(_UNITS)} | {"అయిదు": 5, "ఒక": 1, "సున్న": 0}
_WORDS = _UNIT_FORMS | {word: number for number, word in enumerate(_TEENS, 10)}
_WORDS.update({word: number for number, word in _TENS.items()})
_FUSED = {}
_SPLIT = {}
for tens, tens_word in _TENS.items():
    for unit_word, unit in _UNIT_FORMS.items():
        if unit:
            _FUSED[tens_word + unit_word] = tens + unit
            _SPLIT[tens_word, unit_word] = tens + unit

_WORDS = {unicodedata.normalize("NFC", word): value for word, value in (_WORDS | _FUSED).items()}
_SPLIT = {tuple(unicodedata.normalize("NFC", word) for word in words): value for words, value in _SPLIT.items()}
_THOUSANDS = {"వెయ్యి", "వేయి", "వేలు", "వేల"}
_HUNDREDS = {"వంద", "వందలు", "వందల", "నూట"}
_DIGITS = str.maketrans("౦౧౨౩౪౫౬౭౮౯०१२३४५६७८९", "01234567890123456789")
_MAX_NUMBER = 99_999
_MAX_NUMBER_TOKENS = 7


def _normalize(token: str) -> str:
    punctuation = " ,!?।॥…:;()[]{}\"'“”‘’"
    token = token.lstrip(punctuation).rstrip(punctuation + ".")
    return unicodedata.normalize("NFC", token)


def _scalar(tokens: list[str]) -> int | None:
    if len(tokens) == 2:
        return _SPLIT.get(tuple(tokens))
    if len(tokens) != 1:
        return None
    token = tokens[0]
    digits = token.translate(_DIGITS)
    if digits.isascii() and digits.isdecimal():
        digits = digits.lstrip("0") or "0"
        return int(digits) if len(digits) <= 5 else None
    return _WORDS.get(token)


def _parse_number(tokens: list[str]) -> int | None:
    if not tokens:
        return None

    total = 0
    remainder_limit = _MAX_NUMBER + 1
    for index, token in enumerate(tokens):
        if token in _THOUSANDS:
            prefix = tokens[:index]
            if token in {"వెయ్యి", "వేయి"}:
                if prefix not in ([], ["ఒక"]):
                    return None
                coefficient = 1
            else:
                coefficient = _scalar(prefix)
                if coefficient is None or not 1 <= coefficient <= 99:
                    return None
            total = coefficient * 1000
            remainder_limit = 1000
            tokens = tokens[index + 1:]
            break

    for index, token in enumerate(tokens):
        if token in _HUNDREDS:
            prefix = tokens[:index]
            if token == "నూట":
                remainder = _scalar(tokens[index + 1:])
                if prefix or remainder is None or not 0 < remainder < 100:
                    return None
                return total + 100 + remainder
            coefficient = 1 if token == "వంద" and not prefix else _scalar(prefix)
            if coefficient is None or not 1 <= coefficient <= 9:
                return None
            total += coefficient * 100
            remainder_limit = 100
            tokens = tokens[index + 1:]
            break

    remainder = _scalar(tokens) if tokens else 0
    if remainder is None or remainder >= remainder_limit:
        return None
    return total + remainder


def parse_number(tokens: list[str]) -> int | None:
    return _parse_number([_normalize(token) for token in tokens])


def numbers_in(text: str) -> list[Span]:
    tokens = [_normalize(token) for token in text.split()]
    spans = []
    start = 0
    while start < len(tokens):
        for end in range(min(start + _MAX_NUMBER_TOKENS, len(tokens)), start, -1):
            value = _parse_number(tokens[start:end])
            if value is not None:
                spans.append((value, start, end))
                start = end
                break
        else:
            start += 1
    return spans


def _under_hundred(n: int) -> str:
    if n < 10:
        return _UNITS[n]
    if n < 20:
        return _TEENS[n - 10]
    tens, units = divmod(n, 10)
    return _TENS[tens * 10] + (" " + _UNITS[units] if units else "")


def to_words(n: int) -> str:
    if not 0 <= n <= _MAX_NUMBER:
        raise ValueError("Telugu readback supports numbers from 0 to 99999")
    if n < 100:
        return _under_hundred(n)

    thousands, remainder = divmod(n, 1000)
    words = []
    if thousands == 1:
        words.append("వెయ్యి")
    elif thousands:
        words.extend((_under_hundred(thousands), "వేల" if remainder else "వేలు"))
    hundreds, remainder = divmod(remainder, 100)
    if hundreds == 1:
        words.append("నూట" if remainder else "వంద")
    elif hundreds:
        words.extend((_UNITS[hundreds], "వందల" if remainder else "వందలు"))
    if remainder:
        words.append(_under_hundred(remainder))
    return " ".join(words)


def spoken(n: int) -> str:
    return to_words(n) if 0 <= n <= _MAX_NUMBER else str(n)


def money(n: int, *, change_to: bool = False) -> str:
    if n == 1:
        return "ఒక రూపాయికి" if change_to else "ఒక రూపాయి"
    words = spoken(n)
    prefix, separator, last = words.rpartition(" ")
    linking = {"వందలు": "వందల", "వేలు": "వేల"}.get(last, last)
    currency = "రూపాయలకు" if change_to else "రూపాయలు"
    return f"{prefix}{separator}{linking} {currency}"


DAY_NAMES = dict(zip("mon tue wed thu fri sat sun".split(),
                     "సోమవారం మంగళవారం బుధవారం గురువారం శుక్రవారం శనివారం ఆదివారం".split()))
DAY_IDS = {name: day for day, name in DAY_NAMES.items()} | {"ఈరోజు": "sat"}
ENTRY_NAMES = {"delivery": "పీసుల కూలి", "payment": "అందిన డబ్బు", "deduction": "దారం కోసం కోత"}
QUERY = {"ఎంత", "బాకీ", "బాకి"}
CORRECTIONS = set("తప్పు తప్పింది మార్చు మార్చాలి సరిచేయి సరిచేయాలి".split())
DEDUCTIONS = set("కోత కట్ కోశారు కత్తిరించారు దారం దారానికి".split())
DEDUCTION_TARGET = {"కోత", "దారం", "దారానికి"}
RECEIVED = set("వచ్చాయి అందాయి అందుకున్నాను తీసుకున్నాను".split())
PIECES = {"పీస్", "పీసులు"}
GIVEN = {"ఇచ్చాను", "ఇచ్చా"}
RUPEES = {"రూపాయి", "రూపాయలు"}
CASH = {"డబ్బు", "డబ్బులు"}
YES = {"అవును", "సరే"}
NO = {"కాదు", "వద్దు"}
CONFIRM_WORDS = {"yes": "అవును", "no": "కాదు"}
NUM = set(_WORDS) | _THOUSANDS | _HUNDREDS
DAYS = set(DAY_IDS) | {"ఈ", "రోజు"}
DOMAIN = (NUM | DAYS | QUERY | CORRECTIONS | DEDUCTIONS | RECEIVED | PIECES | GIVEN | RUPEES | CASH
          | YES | NO | {"ఉంది", "కి", "కు", "కోసం"})
GRAMMARS = {
    "IDLE": DOMAIN,
    "ASK_QTY": NUM | PIECES,
    "ASK_RATE": NUM | RUPEES | PIECES,
    "ASK_AMOUNT": NUM | RUPEES,
    "ASK_TYPE": DEDUCTIONS | RECEIVED | CASH | PIECES,
    "ASK_DAY": DAYS,
    "ASK_NEW_AMOUNT": NUM | RUPEES,
    "CONFIRM": YES | NO,
}


def _before(words: list[str], spans: list[Span], nouns: set[str]) -> int | None:
    return next((value for value, _, end in reversed(spans) if end < len(words) and words[end] in nouns), None)


def _day(words: list[str]) -> str | None:
    for index, word in enumerate(words):
        if word in DAY_IDS:
            return DAY_IDS[word]
        if word == "ఈ" and words[index + 1:index + 2] == ["రోజు"]:
            return "sat"
    return None


def parse(transcript: str, state: str) -> Parse:
    words = unicodedata.normalize("NFC", transcript).translate(
        str.maketrans({char: " " for char in ",?!।॥"})
    ).split()
    words = [_normalize(word) for word in words]
    vocabulary = set(words)
    if state == "CONFIRM":
        if vocabulary & NO:
            return Parse("NO")
        if vocabulary & YES:
            return Parse("YES")
    elif state == "ASK_DAY":
        day = _day(words)
        if day is not None:
            return Parse("DAY", {"day": day})
    elif state == "ASK_TYPE":
        if vocabulary & DEDUCTIONS:
            return Parse("DEDUCTION")
        if vocabulary & (RECEIVED | CASH):
            return Parse("PAYMENT")
        if vocabulary & PIECES:
            return Parse("DELIVERY")
    elif state in ("IDLE", "ASK_QTY", "ASK_RATE", "ASK_AMOUNT", "ASK_NEW_AMOUNT"):
        spans = numbers_in(" ".join(words))
        only_number = spans[0][0] if len(spans) == 1 else None
        if state == "IDLE":
            return _parse_idle(words, vocabulary, spans, only_number)
        if only_number is not None:
            slot = {"ASK_QTY": "qty", "ASK_RATE": "rate_paise",
                    "ASK_AMOUNT": "amount_paise", "ASK_NEW_AMOUNT": "new_amount_paise"}[state]
            return Parse("NUMBER", {slot: only_number if state == "ASK_QTY" else only_number * 100})
    return Parse("UNKNOWN")


def _parse_idle(words: list[str], vocabulary: set[str], spans: list[Span], only_number: int | None) -> Parse:
    if vocabulary & QUERY and not vocabulary & CORRECTIONS:
        return Parse("QUERY")

    day = _day(words)
    rate = _before(words, spans, RUPEES)
    amount = rate if rate is not None else only_number
    if vocabulary & CORRECTIONS:
        slots: Slots = {}
        if day is not None:
            slots["day"] = day
        if amount is not None:
            slots["new_amount_paise"] = amount * 100
        if vocabulary & DEDUCTION_TARGET:
            slots["prefer_deduction"] = True
        return Parse("CORRECTION", slots)

    slots = {"day": day or "sat"}
    if vocabulary & (DEDUCTIONS | RECEIVED):
        if amount is not None:
            slots["amount_paise"] = amount * 100
        return Parse("DEDUCTION" if vocabulary & DEDUCTIONS else "PAYMENT", slots)
    if vocabulary & PIECES:
        if only_number is not None:
            slots["qty"] = only_number
        else:
            qty = _before(words, spans, PIECES)
            if qty is not None:
                slots["qty"] = qty
            if rate is not None:
                slots["rate_paise"] = rate * 100
        return Parse("DELIVERY", slots)
    if vocabulary & GIVEN and spans:
        if amount is not None:
            slots["number"] = amount
        return Parse("AMBIGUOUS", slots)
    return Parse("UNKNOWN")


TEMPLATES = {
    "idle": "మీ లెక్క చెప్పండి.",
    "delivery": "{day} ఇచ్చిన పీసులు {qty}. పీసుకు {rate}. మొత్తం {amount}. లెక్కలో చేర్చనా?",
    "payment": "{day} అందిన డబ్బు {amount}. లెక్కలో చేర్చనా?",
    "payment_singular": "{day} అందిన డబ్బు {amount}. లెక్కలో చేర్చనా?",
    "deduction": "{day}, దారం కోసం కోత, {amount}. లెక్కలో చేర్చనా?",
    "correction": "{day} లెక్కలో {entry} {old} అని ఉంది. {new_change_to} మార్చనా?",
    "ASK_QTY": "ఎన్ని పీసులు ఇచ్చారు?",
    "ASK_RATE": "పీసుకు ఎంత?",
    "ASK_AMOUNT": "ఎన్ని రూపాయలు?",
    "ASK_TYPE": "పీసులు ఇచ్చారా, డబ్బులు వచ్చాయా, లేక కోత పెట్టారా?",
    "ASK_DAY": "ఏ రోజు లెక్క?",
    "ASK_NEW_AMOUNT": "సరైన మొత్తం ఎంత?",
    "added": "లెక్కలో చేర్చాను. ఇప్పుడు బాకీ {balance}.",
    "changed": "లెక్క మార్చాను. ఇప్పుడు బాకీ {balance}.",
    "discarded": "సరే, లెక్కలో చేర్చలేదు.",
    "balance": "పీసుల కూలి {work}. అందిన డబ్బు {received}. కోత {deducted}. బాకీ {balance}.",
    "balance_negative": "పీసుల కూలి {work}. అందిన డబ్బు {received}. కోత {deducted}. బాకీ {balance}.",
    "no_entry": "ఆ రోజు లెక్క ఏదీ లేదు.",
    "unknown": "అర్థం కాలేదు. {example}",
    "retry_hint": "కింద ఉన్న బటన్లు కూడా వాడొచ్చు.",
    "already_committed": "ఈ లెక్క ఇదివరకే చేర్చాను.",
    "stale": "ఇప్పుడు తెరపై ఉన్న ప్రశ్న చూడండి.",
    "example_1": "ఈరోజు ఇరవై ఐదు పీసులు ఇచ్చాను",
    "example_2": "ఎంత బాకీ ఉంది",
    "example_3": "రెండు లెక్కలూ తెరిచి పోల్చండి.",
    "example_4": "గురువారం కోత తప్పు",
    "example_5": "ఎంత బాకీ ఉంది",
}
