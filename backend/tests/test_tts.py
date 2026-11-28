import hashlib
from pathlib import Path

import pytest

from app.voice import tts


def test_synthesize_returns_empty_bytes_when_both_engines_are_unavailable(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path,
) -> None:
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.setattr(tts, "_piper_voice", lambda: None)
    monkeypatch.setattr(tts.shutil, "which", lambda program: None)

    text = "एक पीस का कितना?"
    key = hashlib.sha1(text.encode("utf-8")).hexdigest()
    assert tts.synthesize(text) == (key, b"")
    assert tts.cached_wav(key) is None


def test_piper_uses_its_own_cache_and_takes_precedence(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.setenv("DATA_DIR", str(tmp_path))
    monkeypatch.setattr(tts, "_piper_wav", lambda text: b"")
    monkeypatch.setattr(tts, "_espeak_wav", lambda text: b"espeak audio")

    text = "एक पीस का कितना?"
    key = hashlib.sha1(text.encode("utf-8")).hexdigest()
    espeak_path = tmp_path / "tts_cache" / "espeak" / f"{key}.wav"
    piper_path = tmp_path / "tts_cache" / "piper" / f"{key}.wav"
    assert tts.synthesize(text) == (key, b"espeak audio")
    assert tts.cached_wav(key) == espeak_path

    monkeypatch.setattr(tts, "_piper_wav", lambda text: b"piper audio")
    assert tts.synthesize(text) == (key, b"piper audio")
    assert espeak_path.read_bytes() == b"espeak audio"
    assert tts.cached_wav(key) == piper_path
    assert piper_path.read_bytes() == b"piper audio"
