import unicodedata

from . import Parse, Slots

_WORDS = (
    "शून्य एक दो तीन चार पाँच छह सात आठ नौ "
    "दस ग्यारह बारह तेरह चौदह पंद्रह सोलह सत्रह अठारह उन्नीस "
    "बीस इक्कीस बाईस तेईस चौबीस पच्चीस छब्बीस सत्ताईस अट्ठाईस उनतीस "
    "तीस इकतीस बत्तीस तैंतीस चौंतीस पैंतीस छत्तीस सैंतीस अड़तीस उनतालीस "
    "चालीस इकतालीस बयालीस तैंतालीस चवालीस पैंतालीस छियालीस सैंतालीस अड़तालीस उनचास "
    "पचास इक्यावन बावन तिरपन चौवन पचपन छप्पन सत्तावन अट्ठावन उनसठ "
    "साठ इकसठ बासठ तिरसठ चौंसठ पैंसठ छियासठ सड़सठ अड़सठ उनहत्तर "
    "सत्तर इकहत्तर बहत्तर तिहत्तर चौहत्तर पचहत्तर छिहत्तर सतहत्तर अठहत्तर उन्नासी "
    "अस्सी इक्यासी बयासी तिरासी चौरासी पचासी छियासी सत्तासी अट्ठासी नवासी "
    "नब्बे इक्यानवे बानवे तिरानवे चौरानवे पचानवे छियानवे सत्तानवे अट्ठानवे निन्यानवे"
).split()

NUMBER_WORDS = {word: value for value, word in enumerate(_WORDS)}
NUMBER_WORDS.update({
    "जीरो": 0, "सिफ़र": 0, "पांच": 5, "छः": 6, "छह": 6,
    "पन्द्रह": 15, "उन्निस": 19, "बाइस": 22, "तेइस": 23, "छब्बिस": 26,
    "सताईस": 27, "अठाईस": 28, "चौतीस": 34, "उन्चालीस": 39,
    "चौवालीस": 44, "इक्याबन": 51, "सतावन": 57, "अटावन": 58,
    "अठावन": 58, "उन्सठ": 59, "चौसठ": 64, "पैसठ": 65,
    "उनहतर": 69, "छियहत्तर": 76, "सत्तहत्तर": 77, "अट्ठहत्तर": 78,
    "उनासी": 79, "उन्यासी": 79, "सतासी": 87, "अटासी": 88, "अठासी": 88,
    "सतानवे": 97, "अटानवे": 98, "अठानवे": 98, "निन्यानबे": 99,
})
SCALES = {"सौ": 100, "हज़ार": 1000, "हजार": 1000}
_DIGITS = str.maketrans("०१२३४५६७८९", "0123456789")
_MAX_NUMBER = 99_999
_MAX_NUMBER_TOKENS = 5


def _normalize(token: str) -> str:
    token = token.strip(" ,!?।॥…:;()[]{}\"'“”‘’").rstrip(".")
    return unicodedata.normalize("NFC", token)


def _number_token(token: str) -> int | None:
    digits = token.translate(_DIGITS)
    if digits.isascii() and digits.isdecimal():
        digits = digits.lstrip("0") or "0"
        return int(digits) if len(digits) <= 5 else None
    return NUMBER_WORDS.get(token)


def parse_number(tokens: list[str]) -> int | None:
    if not tokens:
        return None

    total = 0
    previous_scale = _MAX_NUMBER + 1
    part = None
    for token in tokens:
        token = _normalize(token)
        scale = SCALES.get(token)
        if scale is None:
            if part is not None:
                return None
            part = _number_token(token)
            if part is None:
                return None
            continue

        coefficient = part if part is not None else 1
        scaled_value = coefficient * scale
        if not 0 < coefficient < 100 or scaled_value >= previous_scale:
            return None
        total += scaled_value
        previous_scale = scale
        part = None

    remainder = part if part is not None else 0
    if remainder >= previous_scale or total + remainder > _MAX_NUMBER:
        return None
    return total + remainder


def numbers_in(text: str) -> list[tuple[int, int, int]]:
    """Return non-overlapping number spans with exclusive end token indexes."""
    tokens = text.split()
    spans = []
    start = 0
    while start < len(tokens):
        for end in range(min(start + _MAX_NUMBER_TOKENS, len(tokens)), start, -1):
            value = parse_number(tokens[start:end])
            if value is not None:
                spans.append((value, start, end))
                start = end
                break
        else:
            start += 1
    return spans


def to_words(n: int) -> str:
    if not 0 <= n <= _MAX_NUMBER:
        raise ValueError("Hindi readback supports numbers from 0 to 99999")
    if n == 0:
        return _WORDS[0]

    thousands, remainder = divmod(n, 1000)
    hundreds, remainder = divmod(remainder, 100)
    words = []
    if thousands:
        words.extend((_WORDS[thousands], "हज़ार"))
    if hundreds:
        words.extend((_WORDS[hundreds], "सौ"))
    if remainder:
        words.append(_WORDS[remainder])
    return " ".join(words)


def spoken(number: int) -> str:
    if number < 0:
        return "ऋण " + spoken(-number)
    if number < 100_000:
        return to_words(number)
    # Two supported inputs can produce a total larger than the input vocabulary.
    scale, word = (10_000_000, "करोड़") if number >= 10_000_000 else (100_000, "लाख")
    quotient, remainder = divmod(number, scale)
    return spoken(quotient) + " " + word + (" " + spoken(remainder) if remainder else "")


DAY_NAMES = dict(zip("mon tue wed thu fri sat sun".split(),
                     "सोमवार मंगलवार बुधवार गुरुवार शुक्रवार शनिवार रविवार".split()))
DAY_IDS = {name: day for day, name in DAY_NAMES.items()} | {"आज": "sat"}
CORRECTIONS = set("गलत गलती बदलो बदलना बदलनी ठीक".split())
DEDUCTIONS = set("कटे कटौती धागे धागा".split())
VARIANTS = {"रूपये": "रुपये", "हां": "हाँ", "पांच": "पाँच"}
CONFIRM_WORDS = {"yes": "हाँ", "no": "नहीं"}


def parse(transcript: str, state: str) -> Parse:
    words = unicodedata.normalize("NFC", transcript).translate(
        str.maketrans({char: " " for char in ",?!।॥"})
    ).split()
    words = [VARIANTS.get(word, word) for word in words]
    vocabulary = set(words)
    spans = numbers_in(" ".join(words))
    only_number = spans[0][0] if len(spans) == 1 else None
    before = {words[end]: value for value, _, end in spans if end < len(words)}
    day = next((DAY_IDS[word] for word in words if word in DAY_IDS), None)
    amount = before.get("रुपये", only_number)

    if state == "CONFIRM":
        if "नहीं" in vocabulary:
            return Parse("NO")
        if "हाँ" in vocabulary:
            return Parse("YES")
    elif state == "ASK_DAY":
        if day:
            return Parse("DAY", {"day": day})
    elif state in ("ASK_QTY", "ASK_RATE", "ASK_AMOUNT", "ASK_NEW_AMOUNT"):
        if only_number is not None:
            slot = {"ASK_QTY": "qty", "ASK_RATE": "rate_paise",
                    "ASK_AMOUNT": "amount_paise", "ASK_NEW_AMOUNT": "new_amount_paise"}[state]
            return Parse("NUMBER", {slot: only_number if state == "ASK_QTY" else only_number * 100})
    elif state == "ASK_TYPE":
        if vocabulary & DEDUCTIONS:
            return Parse("DEDUCTION")
        if vocabulary & {"मिले", "पैसे"}:
            return Parse("PAYMENT")
        if "पीस" in vocabulary:
            return Parse("DELIVERY")
    elif state == "IDLE":
        if vocabulary & {"कितना", "बाकी"} and not vocabulary & CORRECTIONS:
            return Parse("QUERY")
        if vocabulary & CORRECTIONS:
            slots: Slots = {}
            if day:
                slots["day"] = day
            if amount is not None:
                slots["new_amount_paise"] = amount * 100
            if vocabulary & {"कटौती", "धागा", "धागे"}:
                slots["prefer_deduction"] = True
            return Parse("CORRECTION", slots)

        slots = {"day": day or "sat"}
        if vocabulary & DEDUCTIONS or "मिले" in vocabulary:
            if amount is not None:
                slots["amount_paise"] = amount * 100
            return Parse("DEDUCTION" if vocabulary & DEDUCTIONS else "PAYMENT", slots)
        if "पीस" in vocabulary:
            if only_number is not None:
                slots["qty"] = only_number
            else:
                if "पीस" in before:
                    slots["qty"] = before["पीस"]
                if "रुपये" in before:
                    slots["rate_paise"] = before["रुपये"] * 100
            return Parse("DELIVERY", slots)
        if "दिए" in vocabulary and spans:
            if amount is not None:
                slots["number"] = amount
            return Parse("AMBIGUOUS", slots)
    return Parse("UNKNOWN")


ENTRY_NAMES = {
    "delivery": "पीस की कमाई",
    "payment": "मिली रकम",
    "deduction": "धागे की कटौती",
}


NUM = {word for word, value in NUMBER_WORDS.items() if value > 0} | SCALES.keys()
DAYS = set("सोमवार मंगलवार बुधवार गुरुवार शुक्रवार शनिवार रविवार आज".split())
RUPEES = {"रुपये", "रूपये"}
YESNO = {"हाँ", "हां", "नहीं"}
DOMAIN = NUM | DAYS | RUPEES | YESNO | set(
    "पीस दिए मिले कटे कटौती धागे धागा के की का कितना बाकी है गलत "
    "गलती बदलो बदलना बदलनी ठीक थी था".split()
)

GRAMMARS = {
    "IDLE": DOMAIN,
    "ASK_QTY": NUM | {"पीस"},
    "ASK_RATE": NUM | RUPEES | {"पीस"},
    "ASK_AMOUNT": NUM | RUPEES,
    "ASK_TYPE": set("पीस मिले कटौती कटे पैसे".split()),
    "ASK_DAY": DAYS,
    "ASK_NEW_AMOUNT": NUM | RUPEES,
    "CONFIRM": YESNO,
}


TEMPLATES = {
    "idle": "अपना हिसाब बोलिए।",
    "delivery": "{day}, {qty} पीस, {rate} रुपये हर पीस। कुल {amount} रुपये। जोड़ दूँ?",
    "payment": "{day}, {amount} रुपये मिले। जोड़ दूँ?",
    "deduction": "{day}, धागे की कटौती, {amount} रुपये। जोड़ दूँ?",
    "correction": "{day}, {entry}, {old} रुपये से {new} रुपये। बदल दूँ?",
    "ASK_QTY": "कितने पीस?",
    "ASK_RATE": "एक पीस का कितना?",
    "ASK_AMOUNT": "कितने रुपये?",
    "ASK_TYPE": "पीस दिए, पैसे मिले, या कटौती?",
    "ASK_DAY": "किस दिन की?",
    "ASK_NEW_AMOUNT": "सही रकम कितनी है?",
    "added": "जोड़ दिया। अब बाकी: {balance} रुपये।",
    "changed": "बदल दिया। अब बाकी: {balance} रुपये।",
    "discarded": "ठीक है, नहीं जोड़ा।",
    "balance": "काम के {work} रुपये। मिले {received} रुपये। कटौती {deducted} रुपये। बाकी {balance} रुपये।",
    "no_entry": "उस दिन कोई हिसाब नहीं है",
    "unknown": "समझ नहीं आया। {example}",
    "retry_hint": "नीचे बटन भी दबा सकती हैं",
    "already_committed": "यह हिसाब पहले ही दर्ज है।",
    "stale": "कृपया मौजूदा सवाल देखिए।",
    "example_1": "आज पच्चीस पीस दिए",
    "example_2": "कितना बाकी है",
    "example_3": "दोनों हिसाब देखिए",
    "example_4": "गुरुवार की कटौती गलत है",
    "example_5": "कितना बाकी है",
}
