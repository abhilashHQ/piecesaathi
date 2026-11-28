import json
from pathlib import Path

from fastapi import HTTPException

from .. import config
from ..nlu.lang import Lang


def _directory(lang: Lang) -> Path:
    return config.SAMPLES_DIR / "te" if lang == "te" else config.SAMPLES_DIR


def manifest(lang: Lang = "hi") -> list[dict[str, str]]:
    try:
        return json.loads((_directory(lang) / "manifest.json").read_text(encoding="utf-8"))
    except FileNotFoundError:
        return []


def sample_wav_path(sample_id: str, *, lang: Lang = "hi") -> Path:
    if any(sample["id"] == sample_id for sample in manifest(lang)):
        path = _directory(lang) / f"{sample_id}.wav"
        if path.is_file():
            return path
    raise HTTPException(404, "Sample audio not found")
