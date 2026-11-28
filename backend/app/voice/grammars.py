import json
import logging
from collections.abc import Callable

from ..nlu.lang import Lang, get_pack
from ..nlu.lang.hi import DAYS, DOMAIN, GRAMMARS, NUM, RUPEES, YESNO

logger = logging.getLogger(__name__)


def resolve_state(state: str) -> str:
    return state if state in GRAMMARS else "IDLE"


def checked_grammars(find_word: Callable[[str], int], *, lang: Lang = "hi") -> dict[str, str]:
    candidates = get_pack(lang).GRAMMARS
    vocabulary = set().union(*candidates.values())
    dropped = {word for word in vocabulary if find_word(word) == -1}
    if dropped:
        logger.warning("Dropped words absent from the Vosk vocabulary (%s): %s", lang, ", ".join(sorted(dropped)))
    return {
        state: json.dumps([*sorted(words - dropped), "[unk]"], ensure_ascii=False)
        for state, words in candidates.items()
    }
