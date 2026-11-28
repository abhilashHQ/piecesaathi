# PieceSaathi · Hindi and Telugu offline

Implementation specification. [Contract §7](CONTRACT.md#7-languages) defines the wire format. One session owns one language. One dialog machine and one ledger implement both demos. All implementation paths below are relative to the repo.

## 1. Module boundaries and call contracts

Python signatures below use `Lang = Literal["hi", "te"]`, `Span = tuple[int, int, int]` (value, start, exclusive end), and the existing `Parse`, `Slots`, `LedgerView` and `Transition` types. Existing callers can omit every new keyword. The packs are plain Python modules with no voice imports or I/O.

| File under `backend/app/` | Public interface and responsibility |
|---|---|
| `nlu/lang/hi.py`, `nlu/lang/te.py` (new) | Each exports `parse_number(tokens: list[str]) -> int \| None`, `numbers_in(text: str) -> list[Span]`, `to_words(n: int) -> str`, `spoken(n: int) -> str` for signed/large readbacks, and `parse(transcript: str, state: str) -> Parse`. Each owns `DAY_NAMES: dict[str,str]`, `ENTRY_NAMES: dict[str,str]`, `GRAMMARS: dict[str,set[str]]`, and `TEMPLATES: dict[str,str]` keyed by the reply table below. Move the existing Hindi tables, parser, number code, large-number formatter, grammar membership and Hindi strings verbatim. Use the Telugu tables below for the second pack. |
| `nlu/lang/__init__.py` (new) | Export `Lang`, `Span`, `get_pack(lang: Lang) -> ModuleType` (fixed mapping), and the existing `Parse(intent: str, slots: Slots = <empty dict>)` and `Slots = dict[str,str \| int \| bool]` types. Define types before pack selection. Keep the existing import path for callers via re-export. |
| `nlu/numbers.py`, `nlu/parser.py` | Forward the current public number and parser signatures above to the chosen pack with a final keyword-only `lang: Lang = "hi"`. Preserve Hindi exports `NUMBER_WORDS`, `SCALES`, `DAY_NAMES`, `DAY_IDS`, `VARIANTS`, `CORRECTIONS`, `DEDUCTIONS`, `Parse`, `Slots`. |
| `dialog/machine.py` | `step(state: DialogState, parse: Parse, ledger_view: LedgerView, *, lang: Lang = "hi") -> Transition`; `initial_dialog(lang: Lang = "hi") -> DialogState`; `render_reply(key: str, slots: dict, lang: Lang = "hi") -> Reply`. Render the Hindi string and existing English gloss once from typed slots, plus Telugu for `te`. Return `Reply(text_hi: str, text_en: str, text_te: str \| None = None)`. Append `prompt_te: str \| None = None` to existing `DialogState(state, prompt_hi, prompt_en, pending, retries, intent, slots)` with existing defaults. All returns to IDLE use `initial_dialog(lang)`. Keep `LedgerView(rows, balance_paise, current_mission, proposal_id)`, `Action(kind, proposal=None)`, `signed_amount(kind: str, amount: int) -> int` and the transition logic. Retry appends the matching hint once in every rendered language. |
| `ledger/store.py`, `ledger/seed.py` | `load_session(db: Connection, session: str) -> tuple[DialogState,dict,Lang]`; `save_session(db: Connection, session: str, dialog: DialogState, flags: dict, *, lang: Lang) -> None`; `reset(db: Connection, session: str, *, lang: Lang = "hi") -> None`; `snapshot(db: Connection, session: str, dialog: DialogState, flags: dict, *, lang: Lang = "hi") -> tuple[dict,list[dict]]`. Snapshot adds localized fields to derived rows, gaps and amendments. Keep `connection()`, `transaction(db)`, `timestamp()`, `confirmed_id(db,session,proposal_id)`, `commit(db,session,proposal,source)` and `SEED_EVENTS` as today. No translated event copies. |
| `config.py` | `vosk_model_dir(lang: Lang = "hi") -> Path`; `piper_voice_path(lang: Lang = "hi") -> Path`. Keep `data_dir() -> Path`, `cloud_voice_status() -> str`, `STATIC_DIR`, `SAMPLES_DIR`. Existing `VOSK_MODEL_DIR` and `PIPER_VOICE` override only Hindi. Telugu uses the fixed paths in §6. |
| `voice/grammars.py`, `voice/stt.py` | `resolve_state(state: str) -> str` retains IDLE fallback. `checked_grammars(find_word: Callable[[str],int], *, lang: Lang = "hi") -> dict[str,str]`; `is_available(lang: Lang = "hi") -> bool`; `transcribe(audio_bytes: bytes, grammar_state: str, *, lang: Lang = "hi") -> str`. Preserve Hindi grammar constant exports. Cache the model **and its checked grammars** by (language, resolved model directory), capacity at least two. Each utterance gets a fresh recognizer. |
| `voice/tts.py` | `active_engine(lang: Lang = "hi") -> str \| None`, `is_available(lang: Lang = "hi") -> bool`, `synthesize(text: str, *, lang: Lang = "hi") -> tuple[str,bytes]`, `cached_wav(key: str) -> Path \| None`. Reuse the current lazy Piper loader, WAV writer and atomic cache publication. Key loaded voices by model path with capacity for both voices. Keep the current one-argument Hindi render calls and zero-argument Hindi voice lookup used by tests. |
| `service.py` | `state(session: str, *, reset: bool = False, compare_opened: bool = False, lang: Lang = "hi") -> dict` consumes the argument only on reset. `parchi(session: str) -> dict`, `turn(session: str, source: str, content: bytes \| str, proposal_id: str \| None = None) -> dict`. Sample turns pass the id to the service. Confirm buttons pass their wire answer, translated inside the current session transaction. Synthesize the returned turn's local reply after commit. |
| `voice/samples.py` (new) | `manifest(lang: Lang = "hi") -> list[dict[str,str]]`, `sample_wav_path(sample_id: str, *, lang: Lang = "hi") -> Path`. Resolve allowlisted ids from the selected directory. Missing manifest lists as empty, missing id/file maps to HTTP 404. Shared by the service and HTTP file handlers. |
| `api.py`, `main.py` | `ResetRequest(SessionRequest)` adds only `lang: Lang = "hi"`. Routes `reset(body: ResetRequest = ResetRequest(), session: str = "demo") -> dict`, `samples(session: str = "demo") -> list[dict[str,str]]`, `health(lang: Lang = "hi") -> dict`. Keep `state`, `turn`, `confirm`, `parchi`, `compare_opened`, `reply_wav` at their existing paths/signatures. Extend existing response models exactly as §7 requires (`TurnReply` is the wire type). Omit unset Telugu fields even for nested Parchi models, preserve existing nulls. `create_app() -> FastAPI` keeps the Hindi WAV handler, adds the literal Telugu WAV route before the SPA catch-all. `lifespan(app: FastAPI) -> AsyncIterator[None]` warms both models, checks and logs both engines independently. |

**Storage and concurrency.** In the schema initialization transaction inspect `PRAGMA table_info(sessions)` and add the §7 column once under a write lock. Create new tables with the same default. Name the four columns in the upsert. On first access create Hindi. On reset delete only session-owned events and reinitialize dialog, flags and language together. Old JSON without `prompt_te` deserializes using the field default. Preserve existing pending ids, retries, flags and seed rows through migration.

For uploads and sample ids, capture (lang, dialog, reset id) together, resolve the sample against that lang, release the SQLite writer during decode, then compare the captured values inside the apply transaction. Use a fresh internal UUID in `flags_json` on reset (absent on legacy sessions). This distinguishes two runs even when both are Hindi and IDLE. If any value changed, return the current session's stale-prompt reply without applying the transcript. Preserve the original `heard` record. Button confirms still require the matching proposal id and stay idempotent. Use the existing positional `stt.transcribe(audio, state)` call for Hindi to preserve the existing sample/upload test double.

## 2. Telugu integers

| Value | Accepted canonical forms in ascending order |
|---|---|
| 0–9 | సున్నా ఒకటి రెండు మూడు నాలుగు ఐదు ఆరు ఏడు ఎనిమిది తొమ్మిది |
| 10–19 | పది పదకొండు పన్నెండు పదమూడు పద్నాలుగు పదిహేను పదహారు పదిహేడు పద్దెనిమిది పంతొమ్మిది |
| 20, 30, 40, 50, 60, 70, 80, 90 | ఇరవై ముప్పై నలభై యాభై అరవై డెబ్బై ఎనభై తొంభై |
| Aliases | సున్న = 0, ఒక = 1, అయిదు = ఐదు. Apply NFC to lookup keys and input. |

- **1–99.** A tens word followed by exactly one nonzero unit is one number. Generate lookup entries for each tens + unit pair as two tokens and as one concatenated token, including five's alternate spelling. Canonical output uses a space. Test `ఇరవైఐదు`, `ఇరవైఅయిదు`, `ఇరవై ఐదు` and `ఇరవై అయిదు` as 25. Use dictionary matches, never arbitrary substring splitting.
- **Scales.** Parse optional thousands, optional hundreds, optional remainder, in descending order. Bare `వెయ్యి / వేయి` or either preceded by `ఒక` means 1,000. Accept a 1–99 coefficient + `వేలు / వేల` (plural or linking form). Hundreds accept a 1–9 coefficient + `వంద / వందలు / వందల`, bare `వంద` = 100 or `నూట` = 100 followed by an under-100 remainder. Also accept `వెయ్యి నూట ఇరవై` = 1120. `రూపాయలు` is a separate noun outside the numeric span. Reject zero coefficients, repeated/increasing scales, two unrelated numbers as one scalar, and totals above 99,999.
- **Digits and spans.** Accept ASCII, Telugu ౦–౯ and Devanagari ०–९ unsigned decimal digits, also as coefficients. A numeric remainder after a scale must be smaller than that scale. Strip sentence punctuation at token edges. Reject signs and decimal fractions as whole tokens. Scan longest valid span left to right with original whitespace-token offsets, including both halves of a split number. Up to seven tokens are needed (2 + వేల + 1 + వందల + 2). `numbers_in("మూడు వందల రూపాయలు") == [(300,0,2)]`; amount slot = 30,000 paise. A bare amount question accepts exactly one span.
- **Readback.** `to_words(0..99999)` emits canonical split tens. Use `వంద` alone, `నూట` before a remainder, `N వందలు` at the end and `N వందల` before a remainder. Use `వెయ్యి` for 1,000, `N వేలు` at the end and `N వేల` before a remainder for ≥2 thousand. Within spoken currency phrases inflect terminal `వందలు / వేలు` to `వందల / వేల` before `రూపాయలు` (₹300 → `మూడు వందల రూపాయలు`). Use `ఒక రూపాయి` for ₹1. `to_words` raises ValueError outside range. For signed balances and products, `spoken` prefixes `మైనస్` and recursively groups ≥1 lakh / crore with `లక్ష / లక్షలు / లక్షల`, `కోటి / కోట్లు / కోట్ల` using the same final/linking convention. These are output-only scales.

**Number fixtures.** Each input is a complete scalar unless it includes a piece/currency noun, in which case assert the extracted numeric span value.

| Input | Value |
|---|---:|
| సున్నా | 0 |
| ఒకటి | 1 |
| ఐదు | 5 |
| అయిదు | 5 |
| పది | 10 |
| పదకొండు | 11 |
| పన్నెండు | 12 |
| పద్దెనిమిది | 18 |
| పంతొమ్మిది | 19 |
| ఇరవై | 20 |
| ఇరవై ఒకటి | 21 |
| ఇరవైరెండు | 22 |
| ఇరవైనాలుగు | 24 |
| ఇరవై ఐదు | 25 |
| ఇరవైఐదు పీసులు | 25 |
| ఇరవై అయిదు | 25 |
| ముప్పైమూడు | 33 |
| నలభై ఆరు | 46 |
| యాభై ఏడు | 57 |
| అరవై ఎనిమిది | 68 |
| డెబ్బై తొమ్మిది | 79 |
| ఎనభై రెండు | 82 |
| తొంభై తొమ్మిది | 99 |
| వంద | 100 |
| నూట ఇరవై | 120 |
| నూట యాభై | 150 |
| మూడు వందలు | 300 |
| మూడు వందల రూపాయలు | 300 |
| మూడు వందల పది | 310 |
| నాలుగు వందల యాభై | 450 |
| నాలుగు వందల అరవై | 460 |
| వెయ్యి | 1000 |
| వెయ్యి నూట ఇరవై | 1120 |
| రెండు వేలు | 2000 |
| రెండు వేల ఐదు వందలు | 2500 |
| ౨ వేల ౫౦౦ | 2500 |
| ౨౫ | 25 |
| २५ | 25 |
| 99999 | 99999 |
| తొంభై తొమ్మిది వేల తొమ్మిది వందల తొంభై తొమ్మిది | 99999 |

## 3. Parsing and recognition

Normalize Telugu input to NFC, split punctuation as in Hindi, match full tokens. Recognize adjacent `ఈ రోజు` as one day alias without shifting number-span indexes. First explicit day in speech order wins. Map `సోమవారం మంగళవారం బుధవారం గురువారం శుక్రవారం శనివారం ఆదివారం` to `mon tue wed thu fri sat sun`. Both spellings of today map to Saturday.

| IDLE order | Trigger tokens (any within each set) | Slots and effect |
|---|---|---|
| 1 QUERY | Q = `ఎంత బాకీ బాకి`, provided no C token | Speak the four totals. Set the existing balance flag only after a Saturday delivery. |
| 2 CORRECTION | C = `తప్పు తప్పింది మార్చు మార్చాలి సరిచేయి సరిచేయాలి` | Optional day, `new_amount_paise`. Prefer the latest deduction for `కోత దారం దారానికి`, otherwise latest row that day. Missing day/amount and absent target follow Contract §3. |
| 3 DEDUCTION | D = `కోత కట్ కోశారు కత్తిరించారు దారం దారానికి` | Day or Saturday, optional `amount_paise`. Wins over giving and receiving verbs. |
| 4 PAYMENT | R = `వచ్చాయి అందాయి అందుకున్నాను తీసుకున్నాను` | Cash received, day or Saturday, optional `amount_paise`. |
| 5 DELIVERY | P = `పీస్ పీసులు` | Day or Saturday. A single number is quantity. With multiple numbers take quantity immediately before P and rate immediately before U. Preserve missing slots. |
| 6 AMBIGUOUS | G = `ఇచ్చాను ఇచ్చా` plus a number | Keep day or Saturday and unscaled `number` if identifiable. ASK_TYPE assigns it to quantity or converts to paise as appropriate. |
| 7 UNKNOWN | Everything else, including bare yes or no | Stay IDLE and give the current mission example. |

U = `రూపాయి రూపాయలు`, M = `డబ్బు డబ్బులు`. For amounts use the last number directly before U, otherwise the sole number. Convert whole rupees to integer paise exactly once. In ASK_TYPE check D, then R or M, then P. In CONFIRM check NO = `కాదు వద్దు` before YES = `అవును సరే`; mixed answers discard. Neither group can commit in IDLE. ASK_DAY needs a day. ASK_QTY/RATE/AMOUNT/NEW_AMOUNT need a single span. Empty or unusable replies follow the existing retry rules.

**Grammar candidates** (sets of single orthographic tokens). NUM = §2 unit/teen/tens words and aliases, all candidate fused tens-unit words, plus `వంద వందలు వందల నూట వెయ్యి వేయి వేలు వేల`. DAYS = seven day names + `ఈరోజు ఈ రోజు` (three tokens). DOMAIN also includes the separate tokens of multiword expressions. Digits are accepted on the text path. Exclude `పీసు`; the graph contains `పీస్` and `పీసులు`.

| Dialog state | Telugu grammar |
|---|---|
| IDLE | DOMAIN = NUM ∪ DAYS ∪ Q ∪ C ∪ D ∪ R ∪ P ∪ G ∪ U ∪ M ∪ YES ∪ NO ∪ {ఉంది, కి, కు, కోసం} |
| ASK_QTY | NUM ∪ P |
| ASK_RATE | NUM ∪ U ∪ P |
| ASK_AMOUNT | NUM ∪ U |
| ASK_TYPE | D ∪ R ∪ M ∪ P |
| ASK_DAY | DAYS |
| ASK_NEW_AMOUNT | NUM ∪ U |
| CONFIRM | YES ∪ NO |

Check every candidate against **its own** loaded model with `vosk_model_find_word(w) != -1`. Log dropped words per language, sort survivors, append one final `"[unk]"`. The gate explicitly found **ఇరవైరెండు, ఇరవైనాలుగు, ఇరవైఐదు, ముప్పైమూడు**. All four must survive in every NUM state. Split-form support uses the individual tens and units. Always pass state grammar JSON to `KaldiRecognizer(model,16000,grammar_json)`, including IDLE. Keep FFmpeg mono s16le, 16 kHz, current 8,000-byte chunks, intermediate results and final flush. Never switch to open mode on a miss.

## 4. Spoken replies and field rendering

In the table, `{day}` is localized from the day id, `{qty}` is spoken in words, and each money placeholder includes the currency noun. Use ₹ and digits in the English gloss. All money slots come from integer paise divided by 100. The correction's `{entry}` comes from the target row. Thursday's example gives “గురువారం, దారం కోసం కోత. ముందు ముప్పై రూపాయలు. ఇరవై రూపాయలకు మార్చనా?” For the change-to form inflect the final `రూపాయలు → రూపాయలకు` or `రూపాయి → రూపాయికి`. Review markers are editorial.

| Key | Telugu spoken template | English gloss |
|---|---|---|
| idle | మీ లెక్క చెప్పండి. | Tell me your entry. |
| delivery | {day}, {qty} పీసులు. ఒక్కో పీస్‌కి {rate}. మొత్తం {amount}. లెక్కలో చేర్చనా? | {Day}, {qty} pieces at {rate} each. Total {amount}. Shall I add it? |
| payment | {day}, {amount} వచ్చాయి. లెక్కలో చేర్చనా? | {Day}, received {amount}. Shall I add it? |
| deduction | {day}, దారం కోసం కోత, {amount}. లెక్కలో చేర్చనా? | {Day}, thread deduction {amount}. Shall I add it? |
| correction | {day}, {entry}. ముందు {old}. {new_change_to} మార్చనా? | {Day}, {entry}, from {old} to {new}. Shall I change it? |
| ASK_QTY | ఎన్ని పీసులు? | How many pieces? |
| ASK_RATE | ఒక్కో పీస్‌కి ఎంత? | How much per piece? |
| ASK_AMOUNT | ఎన్ని రూపాయలు? | How many rupees? |
| ASK_TYPE | పీసులు ఇచ్చారా, డబ్బులు వచ్చాయా, లేక కోత పెట్టారా? | Pieces delivered, money received, or a deduction? |
| ASK_DAY | ఏ రోజు లెక్క? | Which day? |
| ASK_NEW_AMOUNT | సరైన మొత్తం ఎంత? | What is the correct amount? |
| added | లెక్కలో చేర్చాను. ఇప్పుడు బాకీ {balance}. | Added. Balance now {balance}. |
| changed | లెక్క మార్చాను. ఇప్పుడు బాకీ {balance}. | Changed. Balance now {balance}. |
| discarded | సరే, లెక్కలో చేర్చలేదు. | Okay, not added. |
| balance | పనికి వచ్చిన మొత్తం {work}. అందిన డబ్బు {received}. కోత {deducted}. ఇంకా రావాల్సింది {balance}. | Work {work}. Received {received}. Deductions {deducted}. Balance {balance}. |
| no_entry | ఆ రోజు లెక్క ఏదీ లేదు. | There is no entry that day. |
| unknown | అర్థం కాలేదు. {example} | I didn't understand. {example} |
| retry_hint | కింద ఉన్న బటన్లు కూడా నొక్కవచ్చు. | You can also press the buttons below. |
| already_committed | ఈ లెక్క ఇదివరకే చేర్చాను. | This entry was already recorded. |
| stale | ఇప్పుడు తెరపై ఉన్న ప్రశ్న చూడండి. | Please check the current prompt. |
| example_1 | ఈరోజు ఇరవై ఐదు పీసులు ఇచ్చాను | Today I delivered 25 pieces. |
| example_2, example_5 | ఎంత బాకీ ఉంది | How much is due? |
| example_3 | రెండు లెక్కలూ తెరిచి చూడండి. | Open the two registers to compare them. |
| example_4 | గురువారం కోత తప్పు | Thursday's deduction is wrong. |

Saturday's full readback is “శనివారం, ఇరవై ఐదు పీసులు. ఒక్కో పీస్‌కి పన్నెండు రూపాయలు. మొత్తం మూడు వందల రూపాయలు. లెక్కలో చేర్చనా?” After yes, speak “లెక్కలో చేర్చాను. ఇప్పుడు బాకీ నాలుగు వందల యాభై రూపాయలు.” After Thursday's correction, speak “లెక్క మార్చాను. ఇప్పుడు బాకీ నాలుగు వందల అరవై రూపాయలు.”

Entry labels for correction and gap lines: delivery `పీసుల కూలి` (piecework earnings), payment `అందిన డబ్బు` (payment), deduction `దారం కోసం కోత` (thread deduction). Map the internal thread note `धागा` to `దారం` for display. Missing gap label = `{day}, {entry}`; amended = `{day}, {entry}, ₹{old} నుంచి ₹{new}కి`. Negative balance reply uses the neutral ending `బాకీ {balance}.` so an overpayment is never described as money still to receive. For singular payment use `{amount} వచ్చింది`. [REVIEW] Ask a Telugu-speaking pieceworker to check “దారం కోసం కోత”, “పీసుల కూలి”, “ఒక్కో పీస్‌కి”, and the distinction between earnings and cash received in the balance reply.

## 5. Bundled examples

| Stable id | Telugu synthesis input and label_te | English label | for_state | Mission use |
|---|---|---|---|---|
| sat_qty | ఈరోజు ఇరవై ఐదు పీసులు ఇచ్చాను | I delivered 25 pieces today | IDLE | 1 · Saturday quantity |
| rate | పన్నెండు రూపాయలు | Twelve rupees | ASK_RATE | 1 · unit rate |
| yes | అవును | Yes | CONFIRM | 1 and 4 · commit the pending entry |
| ask_balance | ఎంత బాకీ ఉంది | How much is due? | IDLE | 2 · ask after Saturday |
| fix | గురువారం కోత తప్పు | Thursday's deduction is wrong | IDLE | 4 · select Thursday's deduction |
| new_amount | ఇరవై రూపాయలు | Twenty rupees | ASK_NEW_AMOUNT | 4 · replace ₹30 with ₹20 |

Step 3 uses the existing compare button. Reuse `yes` for the second confirmation. Sample labels describe the WAV in its language. For the Telugu manifest `label_hi` uses the equivalent Hindi phrase (for `sat_qty`, `आज पच्चीस पीस दिए`).

## 6. Image build and runtime

- **Dockerfile.** Keep both stages, one Compose service, `3000:3000`, static assets in `/app/static` and writable data in `/data`. In the current bind-mounted build step extract both local zips to `/models/vosk-model-small-hi-0.22` and `/models/vosk-model-small-te-0.42`. Existing `COPY models/piper/` carries both voices, adjacent ONNX configs and cards. Use `/models/piper/te_IN-padmavathi-medium.onnx`. Reuse installed `piper-tts==1.8.0`, Vosk, ffmpeg and espeak-ng. No new packages, keys, env vars or runtime asset downloads.
- **Sample generation.** `scripts/make_samples.py: main() -> None` builds both manifests during the final image stage. Hindi keeps its six current texts, `recorded/{id}.wav` precedence, eSpeak `-v hi -s 130` fallback, top-level WAVs and manifest byte semantics. For Telugu load Padmavathi once via the already used `PiperVoice.load` and `synthesize_wav(text, wav)` interface, using the voice defaults for clips. Render §5 to mono PCM WAVs in `/app/assets/samples/te/{id}.wav`. Keep the native WAV rate (22,050 Hz); STT performs the 16 kHz conversion. After all six have nonzero frames, write UTF-8 `te/manifest.json` with keys `id,label_hi,label_te,label_en,for_state,url`. Fail the build on a missing model/config or empty clip. Never treat a label as a transcript.
- **TTS and health.** Keep Hindi Piper Pratham → Hindi eSpeak and the existing engine order on cache reads. Telugu uses Padmavathi. Missing Telugu voice reports Telugu TTS unavailable; return local text and `audio_url: null`. STT ready means that language's checked model is loaded and FFmpeg exists. One failed language leaves the other operational. No cloud request in either path.
- **Cache.** For the logical key in Contract §7 store Hindi WAVs in the existing `tts_cache/{engine}/{digest}.wav` and Telugu in `tts_cache/te/piper/{digest}.wav`. Decode the URL key before choosing the directory. Reuse existing Hindi cached URLs after upgrades. Use an atomic rename within the destination directory, including concurrent renders. Neither utterance text nor client-selected filesystem paths enter URLs.
- **Attribution.** Ship the Telugu Vosk model's Apache 2.0 notice and Padmavathi's verbatim `te_IN-padmavathi-medium.MODEL_CARD`. In the implementation's `README-licenses.md` credit the IndicVoices-R dataset (CC BY 4.0), trainer PravalX and the model source; label generated examples synthetic. Carry the font's OFL alongside the font. [Padmavathi model card](https://huggingface.co/rhasspy/piper-voices/blob/7a6c333ec560f0e688371adc2fbb7bbe105028c6/te/te_IN/padmavathi/medium/MODEL_CARD)

## 7. Frontend and print

| File(s) in `frontend/src/` | Contract |
|---|---|
| `i18n.ts` (new) | Export `type Lang = "hi" \| "te"`, `type Copy = {local:string; en:string}`, `hi`, `te`, `type CopyKey = keyof typeof hi`, and `t(lang: Lang, key: CopyKey): Copy`. Require the same keys for Telugu at compile time. Store both bilingual dictionaries here, including dynamic templates with named slots and language-specific English instructions. Render local and English together. Keep machine ids and raw transcripts verbatim. |
| `api.ts`, `mock.ts` | `Api.reset(session:string, lang?:Lang): Promise<State>`, `Api.samples(session?:string): Promise<Sample[]>`, `Api.health(lang?:Lang): Promise<Health>`. Add §7 fields to existing types, read missing `lang` as Hindi. `api(): Promise<Api>`, `resolveSession(): string` and other methods retain their signatures. Mock sessions migrate missing lang to Hindi and return matching typed fixtures for both languages; the mock remains visibly labelled. Use the real API for acceptance. |
| `App.tsx`, `components/Intro.tsx` | On intro show **हिन्दी · Hindi** and **తెలుగు · Telugu**. Let the visitor choose explicitly to start a fresh run. Label the action “Start in Telugu / తెలుగులో మొదలుపెట్టండి” (likewise Hindi) and explain that starting again clears this session. Call `reset(resolveSession(), selectedLang)` once on start. Default skip on a first Hindi visit follows the existing Hindi path. Fetch state first on reload; resuming, replaying, or skipping story chapters must preserve a run. Keep the selector reachable through Replay intro even when `ps_intro_done` is set. Reset demo sends the current state language explicitly. |
| `App.tsx` after selection | While reset is pending, disable interaction. Finish/cancel any active recorder and pending sample playback before allowing a switch. Apply the returned state, clear old conversation, row highlights, comparison, sample selection and audio. Reload samples **with session** and health **with returned lang**. Ignore responses started before the reset (request generation counter). On failure retain the previous confirmed state and offer retry. Never infer language from browser locale or a turn. |
| `components/Demo.tsx`, `Phone.tsx`, `Conversation.tsx`, `ComparePanel.tsx` | Move mission guidance, all state hints, examples, mic/permission/error copy, inspector labels, pending readback, status chips, controls, register headings and reconciliation to the dictionaries. Use explicit ids for suggested clips (step 1 sat_qty, step 2 ask_balance, step 4 fix) instead of matching Hindi label text. Use `*_te` for Telugu server fields, `*_hi` for Hindi, plus English for both. Localize aria labels, tooltips, empty/loading states and story captions too. |
| `format.ts`, `components/ParchiPage.tsx` | `dayInfo(id:DayId, lang?:Lang)` returns local, English and English short day; `rowTitle(row, lang?:Lang): Copy` maps row type and the exact seed note. Preserve rupee arithmetic helpers. Open `/parchi?session=…` directly with `Parchi.lang` as authority. Localize headings, rows, date, changes, gap, footer and print controls. Include `చెల్లింపు ఇంకా నిర్ధారణ కాలేదు` / “Payment unconfirmed”. Display ₹ and the same figures in print and on screen. |
| `components/Intro.tsx`, `components/StoryArtTe.tsx` (new) | The four story illustrations contain Hindi **outlines**. For Telugu, render `StoryArtTe({chapter}: {chapter:1\|2\|3\|5})` from the corresponding editable artwork in `design/story/src/{01-work,02-slips,04-voice,03-registers}.svg`. Use inline SVG text for each inscription, drawn from `i18n.ts`, so local fonts shape the glyphs. Preserve scene and amounts. Keep the existing Hindi artwork. Chapter 4's arrow is shared. |
| `styles.css` | Set the page/document `lang` to the selected language and `lang="en"` on glosses. Use local `@font-face` for “Noto Sans Telugu” with weights 100–900 and select it on `:lang(te)` for headings, body, SVG text and print. Retain Hindi fonts. Allow Telugu line height and wrapping on narrow screens. Wait for `document.fonts.ready` before invoking print. |

**Font to vendor before the build.** Download the unmodified variable font as `frontend/public/fonts/NotoSansTelugu[wdth,wght].ttf` and its companion licence as `frontend/public/fonts/OFL-NotoSansTelugu.txt`. Serve from `/fonts/` in the Vite bundle; use no Google Fonts CDN request. [Font download](https://raw.githubusercontent.com/google/fonts/main/ofl/notosanstelugu/NotoSansTelugu%5Bwdth,wght%5D.ttf) · [OFL download](https://raw.githubusercontent.com/google/fonts/main/ofl/notosanstelugu/OFL.txt)

## 8. Verification for implementation

| Location | Passing evidence |
|---|---|
| Existing `backend/tests/` | Run all 96 existing cases. Hindi parser, grammar, readbacks, samples, button/source semantics, cached digest/URLs and ledger results pass unchanged. Only exact API-shape expectations that receive the optional/default-Hindi `lang` field may gain it. |
| `backend/tests/test_te_numbers.py` | §2 fixtures plus `parse_number(to_words(n).split()) == n` for every 0..99,999. Assert original span offsets for fused/split 25 followed by rate 12, native digits, currency inflection, 7-token upper boundary, negative readback and a large product. Reject empty, fractions, malformed scales and 100000 as input. |
| `backend/tests/test_te_parser.py`, `test_te_machine.py` | Each rule and state, first-match collisions, NO+YES, bare yes in IDLE, missing qty/rate/day, target preference, absent target, repeated hint and decline. Compare the exact Telugu + English strings for all four readbacks, balance, retry and both commit verbs. Assert slots, actions and pending ids before and after retry. |
| `backend/tests/test_language_api.py` | Migrate a real pre-column SQLite fixture with an in-progress Hindi draft. Verify restart/resume, session isolation, missing/invalid/null lang, atomic reset and unchanged seed ids. Invalidate an in-flight Hindi sample/upload by resetting to Telugu during recognition. Verify manifest, both health queries, parchi, localized fields, stale and duplicate confirmations. |
| `backend/tests/test_language_voice.py` | Fake vocabulary lookup for each model and assert exact per-state lists after filtering, unique final `[unk]`, all four fused forms, missing `పీసు`. Verify both startup loads, independent failure states, language-specific model selection, same text in both cache namespaces, historical Hindi URL and missing Telugu WAV. |
| `backend/tests/test_acceptance_te.py` | Mirror `test_acceptance.py` through the text API using §5, including fused 25 and split అయిదు. Run the same assertions again through all six **real bundled sample ids and real STT** in the built image, no transcript stubs. Both paths: seed ₹150 → ASK_RATE → CONFIRM (still ₹150) → yes ₹450 → query (“Work ₹780. Received ₹300. Deductions ₹30. Balance ₹450.”) → compare → fix Thursday → new amount ₹20 → CONFIRM (still ₹450) → yes ₹460. On one run use button confirmation and repeat the proposal id; on the sample run use the yes WAV twice, once per pending proposal, then replay the last **button** id to assert idempotence. Assert `heard.source`, grammar state, Telugu reply/real WAV, flags 1..5, unchanged contractor ₹150, gap lines +₹300/+₹10, two reconciled totals, amendment history 3000→2000 and no leaked state across concurrent Hindi/Telugu sessions. Text-only tests can run with audio unavailable; require WAV playback for the built-image path. |
| Build and browser check | Fresh `docker compose up --build` with no .env or keys; then block external networking. Exercise both intro choices, six clips, a denied mic, reload mid-CONFIRM, direct parchi URL, reset and PDF print at phone width. Inspect all four illustrations, labels, print glyphs, English glosses, network panel and both independent health responses. Release check fails on a missing Telugu asset or an unavailable built-image voice. |

**Evidence limits.** The JSON records 6/6 normalized matches with Piper and narrow per-step Telugu grammars. The quantity transcript is `ఈరోజు ఇరవైఐదు పీసులు ఇచ్చాను`; open recognition split today and used `అయిదు`. Open recognition also split Thursday as `గురువా రం`. The JSON is the measurement used here; the older gate Markdown describes an earlier blocked run. [Recorded gate results](research/telugu_gate_results.json)

- [REVIEW] Run the six WAVs with the **final state grammars**, especially the wider shared IDLE grammar. Record raw transcripts and parsed slots. The gate used narrower lists for recording, querying and correcting.
- [REVIEW] Have native Telugu speakers review the worker-facing copy in §4, intro, example delivery, parchi and spoken number inflections, including one rupee, lakhs and negative balances. Check mobile/print rendering once the font is vendored.
- [REVIEW] Record real Telugu speakers with a phone mic in ordinary room noise. Include unfamiliar quantities/rates, split/fused 25, yes/no, and a wrong amount followed by discard. Synthetic recognition gives no measured real-speaker success rate.
