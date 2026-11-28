# PieceSaathi: Round 2 build spec

Voice-first earnings ledger for women who do piece-rate embroidery at home.
Theme: Livelihoods and small business. Deadline: 30 Nov 2026, 11:59 pm. Submit once.

This spec came out of two sparring rounds between Claude and Codex (gpt-6.2-astra, high reasoning). Where they disagreed, the call that was kept is marked **Decision**.

---

## 1. The story in one line

Settlement day. The contractor's register says ₹150 is due. Shabana's own spoken khata shows ₹460, and every rupee of the ₹310 gap traces to a dated line she can point at: a ₹300 bundle the contractor never counted, and a thread deduction she remembers as ₹20, not ₹30.

Shabana is a clearly labelled fictional example. Don't claim she can't read. The two registers can disagree even when everyone reads perfectly, and that framing is more honest.

### The numbers (all demo states must hit these exactly)

| Event | Entry | Her balance |
|---|---|---|
| Mon | 40 pieces × ₹12 delivered | ₹480 |
| Wed | ₹300 cash received | ₹180 |
| Thu | ₹30 thread deduction | **₹150** (seed state, matches the contractor) |
| Sat (judge speaks it) | 25 pieces × ₹12 = ₹300 | **₹450** |
| Correction (judge speaks it) | Thu deduction ₹30 → ₹20 | **₹460** |

Contractor register: ₹150. Gap: ₹310 = ₹300 (Saturday bundle missing) + ₹10 (deduction dispute).

---

## 2. The website, screen by screen

It's one page. Every Hindi line gets an English gloss underneath, because most judges won't speak Hindi.

### Persistent guidance strip (top of the page, always visible)
These four steps are the guidance and the live progress. Each one ticks the moment it's done.
1. **Saturday ka bundle boliye.** Record Saturday's bundle.
2. **Baaki poochiye.** Ask what's due.
3. **Farak dhoondiye.** Find the difference.
4. **Galti theek kijiye.** Fix the mistake.

Only the current step is highlighted, and it shows the exact sentence to say, for example "आज पच्चीस पीस दिए".

### Screen A: Backstory and setup (same screen as the mic, no gate)
- A short strip at the top tells the story: "Shabana is paid by the piece. Today is settlement day. The contractor's register says ₹150 is due. Has Saturday's bundle been counted?"
- Below it is her khata, seeded Mon to Thu, with a balance of ₹150.
- A big push-to-talk mic sits next to a **"Try a recorded Hindi example"** button. That button sends real recorded audio through the same recognizer, so judges with no mic, or who don't speak Hindi, still see genuine recognition.
- Small status chips are honest about dependencies: "Offline Hindi speech: ready". If no key is set, it says "Cloud voice: key not set (optional)".

**Decision:** no timed or skippable intro animation on the site. The backstory sits directly above a working mic, so a judge can act within 5 seconds. The flying-paper-slips animation goes in the video only.

### Screen B: Record the bundle (step 1)
1. The judge says "आज पच्चीस पीस दिए".
2. The app asks "Ek piece ka kitna?" ("How much per piece?") as a recorded prompt.
3. The judge says "बारह रुपये".
4. The app reads back "Shanivaar, pachchees piece, baarah rupaye har piece. Kul teen sau. Jod doon?"
5. **The balance stays at ₹150 until "haan".** On confirm, the dated Saturday row animates into the khata and the balance ticks up to **₹450**. That tick is the main live update.

Under the latest entry there's a **"What did it hear?"** link. It expands to show the raw transcript, the parsed fields (intent, day, qty, rate, amount) and the arithmetic. It stays collapsed by default, so the user story stays clean and judges can still inspect it.

### Screen C: Ask and compare (steps 2 and 3)
- The judge asks "कितना बाकी है?" and the app speaks "₹450".
- The **contractor's register** slides in beside hers. Mon to Thu match row for row. The Saturday ₹300 row exists only in hers and pulses. The gap explanation fills in live: "₹450 vs ₹150 = Saturday ka ₹300 bundle."

### Screen D: Correct and payoff (step 4)
1. The judge says "Guruvaar ki katauti tees nahi, bees thi".
2. The app reads back old and new values: "Guruvaar, dhaage ki katauti, ₹30 se ₹20. Badal doon?"
3. On "haan", the Thursday row shows ₹30 struck out and ₹20 next to it, and the balance moves to **₹460**.
4. **Payoff, the Hisaab Parchi.** A printable Hindi settlement slip (print view, Save as PDF) with every dated line, the amendment history, and a two-line reconciliation against the contractor: +₹300 Saturday bundle, +₹10 Thursday correction = ₹310. A footer card reads "Aapne kya badla" (what you changed) and summarises the run. Payment stays marked "unconfirmed". The app helps her ask the right question. It doesn't claim she's owed money.
5. There's a **Reset demo** button, and an **"Open my own empty khata"** button for free play.

---

## 3. Voice pipeline (fully offline, no keys)

- **Capture:** push-to-talk. The browser records a short clip and POSTs it over HTTP. No WebSockets, no streaming, no waveform.
- **Decode:** FFmpeg inside the container converts the clip to 16 kHz mono s16le PCM.
- **ASR:** the Vosk small Hindi model (`vosk-model-small-hi-0.22`, 44 MB zip), bundled in the image.
  - **Decision (changed after a real container test, see section 9):** use a **restricted vocabulary per step**, passed as the grammar argument to `KaldiRecognizer`. This overturns the earlier call for free recognition.
    - Free recognition invented confident wrong numbers. "चालीस पीस दिए बारह रुपये पीस" came out as "चालीस लाख रुपये फीस", and "बारह रुपये" came out as "पालक रूपये".
    - With the domain word list, the same phrases mostly came back right. When it failed, it failed by **dropping** the number, which the parser can detect and re-ask.
  - Readback plus confirm stays mandatory, because restricted vocab can still swap one number for another (it heard "तीस" as "पीस" once).
  - Use separate grammars per step: a domain grammar (numbers, sau, piece, rupaye, diye, mile, kata, katauti, dhaaga, baaki, kitna, days, [unk]) and a yes/no grammar (हाँ, हां, नहीं, [unk]).
  - Every word in the test list exists in the model vocabulary (checked with `vosk_model_find_word`).
- **Flow is slot by slot.** First "Kitne piece?", then "Ek piece ka kitna?". Don't rely on one compound sentence.
  - Corrections work the same way: "Kaun sa din?" → "Guruvaar". "Nayi raqam?" → "Bees".
  - "तीस नहीं बीस थी" in one breath failed in testing, so it's out.
- **NLU:** a deterministic Hindi parser over the restricted transcript.
  - It handles number words, the intents (delivery, payment, deduction, query, correction, confirm) and days of the week.
  - If a slot comes back with no number, the app re-asks that one slot.
  - A delivery needs **both qty and rate**. If either is missing, the app asks a follow-up question.
  - "diye" on its own is ambiguous. "धागे के लिए तीस रुपये दिए" (₹30 paid for thread) is a deduction, not a delivery. When the type is unclear, the app asks.
  - Rupees are whole numbers only. Rates like dedh or saadhe aren't supported in Round 2.
- **TTS:** fixed prompts are recorded by a real Hindi speaker. Dynamic amounts and readbacks use eSpeak NG Hindi.
  - **Decision:** skip the 99 hand-recorded number clips. Spend that time getting a second Hindi speaker to test the app unaided.
  - Piper has a published Hindi voice (`hi_IN-pratham`). It's off the Round 2 critical path and becomes a Round 3 upgrade.
- **Optional cloud path:** if `SARVAM_API_KEY` is set, Sarvam STT/TTS can replace Vosk/eSpeak. When the key is missing, the app shows "key not set" and still works fully.
- **Fallback:** every voice step also has Confirm and Retry buttons, so a dead mic never blocks the flow.
  - Spoken "नहीं" was the least reliable word in testing, so the visible हाँ / नहीं buttons are required.

## 4. Data model

- **Event-sourced SQLite** stored on a Docker volume. Events are confirmed `delivery`, `payment`, `deduction` and `correction`.
- Each event stores the work date, amounts in integer **paise**, qty and rate for deliveries, and for corrections the original event ID plus old and new values.
- The balance is always derived from events and never stored. The amendment history on the parchi comes free from this.
- A unique **confirmation ID** on every proposed entry means a double "haan" or double tap books only once.
- Seed data is the Mon to Thu week. Reset reloads it.

## 5. Stack and repo

- One Compose service on **port 3000**. FastAPI serves the built frontend (Vite + React, or plain HTML/JS) plus the API. Port 3000 must show the PieceSaathi main screen, not a FastAPI docs or default page.
- The image is built from `python:3.12-slim`. It contains FFmpeg, eSpeak NG, vosk 0.3.45, the Vosk Hindi model, the recorded prompts and the sample utterances. A test build came out at about 1 GB.
  - vosk ships Linux x86_64 and aarch64 wheels, so judges on Apple Silicon Macs are fine.
  - The frontend is built in a Node stage of a multi-stage Dockerfile, so judges don't need Node.
- **Commit the model zip into the repo** (44 MB, under GitHub's 100 MB file limit) and unzip it during the build. Downloading it from alphacephei.com at build time means a dead mirror on judging day fails `docker compose up`.
- **Env vars:** don't use `env_file:` in compose.
  - A plain `env_file: .env` makes Compose error out when `.env` is missing, which breaks a hard rule.
  - `required: false` exists, but only on Compose 2.24 and newer, and judges' versions are unknown.
  - Use `environment: SARVAM_API_KEY: ${SARVAM_API_KEY:-}`. It picks up a `.env` if there is one and stays empty otherwise.
- `.env.example` lists `SARVAM_API_KEY=` with an empty value. The app starts with no `.env`.

```yaml
services:
  app:
    build: .
    ports:
      - "3000:3000"
    environment:
      SARVAM_API_KEY: ${SARVAM_API_KEY:-}
    volumes:
      - data:/data
volumes:
  data:
```

- **Own-code rule:** create a **fresh repo on or after 27 Nov** and commit in small steps through the hackathon, so the history shows the work was done in the window. Target well over 300 lines of her own code. Starter templates with small changes fail, and so would copying the test skeleton from section 9.
- **Live link (optional):** the browser only allows mic access on HTTPS or localhost. A plain-HTTP public link would load the page but the mic would never work.
- The README covers: one command to run, the fact that the first image pull needs internet and after that everything runs offline, the judge path (the 4 steps), and the architecture.
- **Offline acceptance test:** turn Wi-Fi off, restart the container, then do a fresh spoken entry, a correction and an audible balance, all with no keys.

## 6. Three-minute YouTube demo

| Time | Beat |
|---|---|
| 0:00 to 0:20 | Paper-slip animation and Shabana's settlement question. Contractor says ₹150. |
| 0:20 to 1:15 | **Live mic, one uninterrupted take.** A real Hindi speaker records the Saturday bundle and answers the rate prompt. Readback, "haan", balance ₹150 → ₹450. |
| 1:15 to 2:00 | "Kitna baaki hai?" The contractor register slides in and the missing Saturday row lights up. |
| 2:00 to 2:40 | Voice correction of Thursday, ₹460, print the Hisaab Parchi. |
| 2:40 to 3:00 | Wi-Fi off, a different amount still works, `docker compose up` with no keys. Close on the pilot question: can a worker find and explain a mismatch unaided? |

Hindi audio stays audible throughout, with burned-in English subtitles.

## 7. Pitch deck outline (only text is read, so write it as text)

1. **Problem.** Home-based piece-rate workers keep their records in memory, on paper slips and in the contractor's register. SEWA documented poor record-keeping and irregular payments among embroidery workers in East Delhi.
2. **Solution.** A spoken khata with readback, confirm, correction, and a settlement slip she can put beside the contractor's register.
3. **Users and market.** Hindi-speaking home-based garment workers. Size it bottom-up from a worker collective (a historical SEWA case reports about 800 embroidery workers linked to its Delhi centres) and then cite national home-based worker figures. Every number needs a source.
4. **Dependencies and risk.**
   - Vosk and eSpeak are open source and offline, so they cost ₹0 per minute.
   - Optional Sarvam costs about ₹30 per audio hour for STT and ₹30 per 10K characters for TTS. If Sarvam gets expensive or goes away, the app falls back to offline.
   - Risk: ASR accuracy on numbers. Mitigation: mandatory readback and confirm.
5. **Go-to-market.** Pilot through one worker collective. The metric is whether a worker can find and explain a mismatch unaided. Then onboard through collective organisers.
6. **Round 3 roadmap.**
   - Partial acceptance (25 delivered, 22 accepted, 3 pending).
   - Rate changes per design.
   - Multiple contractors.
   - Piper Hindi voice.
   - Android PWA.

## 8. Day-by-day cut

- **27 Nov (half day):** get one real Hindi recording through Docker → FFmpeg → Vosk and back as a spoken readback. Test changed quantities and rates with a second speaker. If compound sentences fail, switch to two prompts (qty, then rate) right away.
- **28 Nov:** ledger events, confirm, correction, both registers. Verify ₹150 → ₹450 → ₹460, duplicate confirm, and persistence after a restart.
- **29 Nov:** the single-page UI, guidance strip, English glosses, recorded-example button, "What did it hear?", parchi print view, README. Have an outsider clone the repo, run `docker compose up` cold, deny the mic once, then try their own amount. **Freeze features after this test.**
- **30 Nov:** record and subtitle the video, write the deck, rerun the judge path, submit. Live hosting only if everything else is done.

**Cut first if behind:** animations, then Piper, then the Sarvam path, then the live link. **Never cut:** readback and confirm, the correction, the parchi, keyless startup.

## 9. Rules check (official Round 2 build requirements vs this plan)

| Rule (from the dashboard) | How the plan meets it | Verified? |
|---|---|---|
| Public GitHub repo | Fresh public repo created 27 Nov or later | Her job |
| `docker-compose.yml`, app starts with one command | Single service, `build: .`, `docker compose up` builds and runs | Yes, skeleton built and started |
| App on a port from compose, port shows the app (not a default page) | `3000:3000`, `/` serves the PieceSaathi screen | Yes |
| Main screen works with no secret keys, "key not set" for key features | Offline Vosk + eSpeak path needs no keys. Sarvam chip shows "key not set (optional)" | Yes, ran with no `.env` |
| `.env.example` with placeholders, app starts without `.env` | `environment: ${VAR:-}` instead of `env_file` | Yes |
| ~300+ lines of own code written during the hackathon, no lightly edited template | Fresh repo, incremental commits 27 to 30 Nov | Her job |
| YouTube demo, public or unlisted, 3 min or less | Section 6 beats total 3:00. Vimeo and Drive links get rejected | Her job |
| Deck PDF, text only read, 30 pages / 10 MB max | Section 7 outline, all key points written as text | Her job |
| Live link optional, must stay reachable during evaluation, must match the repo | Only if time allows, and only on HTTPS so the mic works | Optional |
| Submit once, by 30 Nov 11:59 pm | Drafts auto-submit at the deadline. A failed link check sends it back to draft with an email | Her job |
| Organisers' tip: a friend clones and starts it | Day 3 cold-start test by an outsider | Her job |

### Container test I ran (throwaway skeleton, deleted afterwards)
- `python:3.12-slim` + ffmpeg + espeak-ng + vosk 0.3.45 + `vosk-model-small-hi-0.22`. The image was about 1.06 GB and the cold build took about 4 minutes on this machine.
- `/` returned the main screen with "Cloud voice: key not set (optional)" and no `.env`.
- Hindi roundtrip: eSpeak speaks the phrase, FFmpeg converts it to 16 kHz mono, Vosk transcribes it.

| Phrase | Free recognition | Restricted domain vocab |
|---|---|---|
| पच्चीस पीस दिए | पच्चीस फीसदी है | पच्चीस |
| बारह रुपये | पालक ले | रूपये (number dropped, re-ask) |
| चालीस पीस दिए बारह रुपये पीस | **चालीस लाख रुपये फीस** | चालीस पीस बारह रूपये पीस |
| तीन सौ रुपये मिले | तीन सौ रुपये मिले | तीन सौ रूपये मिले |
| धागे के तीस रुपये कटे | आगे के तीस रुपये | धागे तीस रूपये / धागे के पीस रूपये |
| कितना बाकी है | के चारबाग बाकी है | कितना बाकी है |
| गुरुवार की कटौती तीस नहीं बीस थी | चूरू मां की कटौती तीसरा ही भी इसी | बाकी कटौती तीस बीस थी |
| हाँ / नहीं (yes/no grammar) | हाँ / ही | हां / नहीं, one blank |

**Caveat:** this test used a synthetic eSpeak voice. A real human voice will score differently, likely better on some words and worse on others. The day-1 test with two real Hindi speakers is still the gate. If restricted-vocab accuracy on real voices is bad, switch the default to Sarvam with a key and keep Vosk as the keyless fallback.
