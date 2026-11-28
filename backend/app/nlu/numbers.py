from .lang import Lang, Span, get_pack
from .lang.hi import NUMBER_WORDS as NUMBER_WORDS, SCALES as SCALES


def parse_number(tokens: list[str], *, lang: Lang = "hi") -> int | None:
    return get_pack(lang).parse_number(tokens)


def numbers_in(text: str, *, lang: Lang = "hi") -> list[Span]:
    return get_pack(lang).numbers_in(text)


def to_words(n: int, *, lang: Lang = "hi") -> str:
    return get_pack(lang).to_words(n)



def spoken(n: int, *, lang: Lang = "hi") -> str:
    return get_pack(lang).spoken(n)
