# AGENTS.md: hard rules for any coding agent working in this repo

You are building **PieceSaathi**, a voice-first earnings ledger (Hindi), for a hackathon with strict automated checks. Read `docs/SPEC.md` (product) and `docs/CONTRACT.md` (API + dialog contract) before touching code. The contract is binding: do not rename endpoints, fields, states or files it defines. If you think the contract is wrong, stop and say so in your final message instead of silently changing it.

## Non-negotiable judge rules (a violation = disqualification)
1. `docker compose up` from a fresh clone must build and start the app with **no `.env` file and no API keys**. Never use `env_file:` in compose. Env vars go through `environment:` with `${VAR:-}` defaults.
2. The app is served on container port 3000, mapped `3000:3000`. `GET /` must return the PieceSaathi UI, never a framework default page or JSON.
3. Any feature needing a key must degrade to a visible "key not set" state, never crash.
4. `.env.example` lists every env var with empty placeholder values.
5. Nothing at build or run time may depend on a network download other than Docker base images, apt and pip/npm packages. The Vosk model is vendored at `models/vosk-model-small-hi-0.22.zip`.

## Architecture (locked)
- One Compose service `app`. Multi-stage `Dockerfile`: stage 1 `node:22-slim` builds `frontend/` (Vite + React + TypeScript) to `frontend/dist`; stage 2 `python:3.12-slim` with `ffmpeg espeak-ng` from apt, installs `backend/requirements.txt`, copies `frontend/dist` to `/app/static`, unzips the vendored model to `/models`.
- Backend: FastAPI + uvicorn in `backend/app/`. Package layout:
  - `main.py` app factory, mounts `/api` router and serves `/app/static` (SPA: unknown non-`/api` paths return `index.html`).
  - `voice/stt.py` FFmpeg decode to 16 kHz mono s16le, Vosk `KaldiRecognizer(model, 16000, grammar_json)`, feed in 8000-byte chunks, `FinalResult()`. Model loaded once at startup.
  - `voice/grammars.py` the per-state word lists (see CONTRACT). Every word must pass `model.vosk_model_find_word(w) != -1`; a startup self-check logs and drops unknown words.
  - `voice/tts.py` returns WAV bytes. Uses `espeak-ng -v hi --stdout`. Text passed as an argv element, never through a shell, never via URL query string. Cache by sha1 of text in `/data/tts_cache/`.
  - `nlu/numbers.py` Hindi number words to int (0 to 99999): all of 1 to 99 as irregular words incl. spelling variants (पांच/पाँच, रुपये/रूपये, हां/हाँ), plus सौ, हज़ार/हजार compounds ("तीन सौ", "दो हज़ार पांच सौ"), plus Devanagari and ASCII digits.
  - `nlu/parser.py` transcript + dialog state -> structured parse (intent, slots). Pure function, no IO.
  - `dialog/machine.py` the slot-filling state machine. Pure, deterministic, unit-tested.
  - `ledger/store.py` SQLite (`/data/piecesaathi.db`, path from env `DATA_DIR` default `/data`, falls back to `./data` when not writable). Event-sourced. Amounts in integer paise. Balance is always derived.
  - `ledger/seed.py` the demo week (CONTRACT section "Seed").
- Python 3.12, type hints, `pytest` tests in `backend/tests/`. Pure modules (numbers, parser, machine, ledger) must be testable on the host without Vosk or ffmpeg installed: import those lazily inside `voice/`.

## Coding rules
- No filler comments. No comments explaining obvious code.
- No new dependencies beyond: fastapi, uvicorn[standard], python-multipart, vosk==0.3.45, pytest, httpx (tests). Frontend: react, react-dom, vite, typescript, @vitejs/plugin-react. Ask (in your final message) before adding anything else.
- Never commit, push, or run `git` commands that change history. Leave changes uncommitted.
- Never invent library APIs. If unsure an API exists, check the installed package source.
- Do not touch files outside the scope your task names.
- When you finish, your final message must list: files changed, commands you ran to verify, their actual output summary, and anything you could not verify.
