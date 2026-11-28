from dataclasses import dataclass, field
from types import ModuleType
from typing import Literal

Lang = Literal["hi", "te"]
Span = tuple[int, int, int]
Slots = dict[str, str | int | bool]


@dataclass
class Parse:
    intent: str
    slots: Slots = field(default_factory=dict)


from . import hi, te

_PACKS = {"hi": hi, "te": te}


def get_pack(lang: Lang) -> ModuleType:
    return _PACKS[lang]
