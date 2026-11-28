from .lang import Lang, Parse as Parse, Slots as Slots, get_pack
from .lang.hi import (
    CORRECTIONS as CORRECTIONS,
    DAY_IDS as DAY_IDS,
    DAY_NAMES as DAY_NAMES,
    DEDUCTIONS as DEDUCTIONS,
    VARIANTS as VARIANTS,
)


def parse(transcript: str, state: str, *, lang: Lang = "hi") -> Parse:
    return get_pack(lang).parse(transcript, state)
