# PieceSaathi contract (binding for backend and frontend)

Everything here is fixed. Backend and frontend are built by different agents against this file.

## 1. Demo world

- Session id: query or body param `session`, default `"demo"`. Each session has its own events, dialog state and mission flags.
- "Today" (`आज`) is always **शनिवार** (Saturday) in every session.
- Days, in order: सोमवार मंगलवार बुधवार गुरुवार शुक्रवार शनिवार रविवार. In JSON, use the ids `mon tue wed thu fri sat sun`.

### Seed (`POST /api/reset` and first access of a session)
| seed id | type | day | qty | rate | amount | note |
|---|---|---|---|---|---|---|
| `seed-1` | delivery | mon | 40 | 1200 paise | 48000 | |
| `seed-2` | payment | wed | | | 30000 | |
| `seed-3` | deduction | thu | | | 3000 | धागा |

- Seeded balance: 48000 − 30000 − 3000 = **15000 paise (₹150)**.
- **Contractor register:** an immutable copy of the three seed rows, balance 15000. It never changes.

### Acceptance numbers (must hold, covered by tests)
1. After seed: balance 15000.
2. Add a Saturday delivery of 25 × 1200: balance **45000**.
3. Correct `seed-3` from 3000 to 2000: balance **46000**.
4. Gap vs contractor is 31000, made of two gap lines: +30000 (Saturday bundle, row only in mine) and +1000 (Thursday deduction amended, 3000 → 2000).
5. Confirming the same `proposal_id` twice creates exactly one event. The second call returns `already_committed: true`.

## 2. Events (SQLite, event-sourced)

Table `events`:
- `id` TEXT PK (seed ids as above, otherwise uuid4 hex)
- `session` TEXT, `seq` INTEGER
- `type` TEXT ∈ delivery | payment | deduction | correction
- `day` TEXT, `qty` INTEGER NULL, `rate_paise` INTEGER NULL, `amount_paise` INTEGER, `note` TEXT NULL
- `target_id` TEXT NULL (corrections only), `old_amount_paise` INTEGER NULL, `new_amount_paise` INTEGER NULL
- `confirmation_id` TEXT UNIQUE NULL, `source` TEXT ∈ seed | voice | button | text, `created_at` TEXT ISO

Rules:
- A correction never mutates the target. The derived row uses the latest correction's `new_amount_paise` and exposes `amended: {old_paise, new_paise}`.
- Balance = Σ delivery − Σ payment − Σ deduction, computed over derived amounts.

Table `sessions`: `session` PK, `dialog_json` TEXT, `flags_json` TEXT (`asked_balance_after_sat`, `compare_opened`), `lang` TEXT NOT NULL DEFAULT 'hi' CHECK (lang IN ('hi','te')).

## 3. Dialog state machine (server-side, pure function in `dialog/machine.py`)

Signature: `step(state: DialogState, parse: Parse, ledger_view, *, lang="hi") -> (DialogState, Reply, Action|None)`. The words in §§3–4 describe Hindi. Telugu uses the same transitions and the tables in [I18N_DESIGN.md](I18N_DESIGN.md).

Actions are `commit(proposal)` or `discard`. Grammar is chosen by state.

| State | Grammar set | Expects | Next |
|---|---|---|---|
| IDLE | DOMAIN | an intent | see intent rules |
| ASK_QTY | NUM + पीस | number | ASK_RATE, or CONFIRM if rate already known |
| ASK_RATE | NUM + रुपये रूपये पीस | number | CONFIRM |
| ASK_AMOUNT | NUM + रुपये रूपये | number | CONFIRM |
| ASK_TYPE | पीस मिले कटौती कटे पैसे | type word | resumes the right flow, keeping slots already filled |
| ASK_DAY | DAYS + आज | day | ASK_NEW_AMOUNT (correction) |
| ASK_NEW_AMOUNT | NUM + रुपये रूपये | number | CONFIRM |
| CONFIRM | YESNO (हाँ हां नहीं) | yes or no | yes: commit, then IDLE. no: discard, then IDLE |

In any ASK_* or CONFIRM state, a transcript with no usable value re-asks the same question and increments `retries`. After 2 retries the reply adds the hint "नीचे बटन भी दबा सकती हैं" ("you can also press the buttons below") and stays in the same state. No state ever crashes on an empty transcript.

### Intent rules in IDLE (first match wins)
1. **QUERY:** contains कितना or बाकी, and no correction word. The reply speaks the breakdown: work done, received, deductions, balance. If a Saturday delivery exists, set flag `asked_balance_after_sat`.
2. **CORRECTION:** contains any of गलत गलती बदलो बदलना बदलनी ठीक. Slots: day (if spoken), new amount (if spoken). The target is the latest non-correction derived row on that day; prefer a deduction if कटौती/धागा is present. If no row exists that day, reply "उस दिन कोई हिसाब नहीं है" ("there is no entry that day") and stay IDLE. Missing day goes to ASK_DAY. Missing amount goes to ASK_NEW_AMOUNT.
3. **DEDUCTION:** contains कटे, कटौती, धागे or धागा. This wins over दिए ("धागे के तीस रुपये दिए" is a deduction). Amount comes from the number before रुपये, or the only number. Missing goes to ASK_AMOUNT. Day defaults to आज.
4. **PAYMENT:** contains मिले. Same amount handling.
5. **DELIVERY:** contains पीस. qty is the number immediately before पीस. rate is the number immediately before "रुपये/रूपये (पीस)?". If there's exactly one number and पीस, it's qty. Missing qty goes to ASK_QTY, missing rate to ASK_RATE. Day defaults to आज, or the day word if spoken.
6. **AMBIGUOUS:** contains दिए plus a number, but none of the above. Go to ASK_TYPE.
7. Otherwise **UNKNOWN**. Reply "समझ नहीं आया" ("I didn't understand") plus the current mission step's example sentence. Stay IDLE.

### Proposal (pending in CONFIRM)
`{proposal_id, type, day, qty?, rate_paise?, amount_paise, note?, target_id?, old_amount_paise?, new_amount_paise?}`

`proposal_id` is a fresh uuid4 hex. On commit it becomes the event's `confirmation_id`.

### Readback texts (Hindi spoken, English gloss)
Numbers are spoken as Hindi words via `nlu/numbers.to_words`.
- Delivery: "शनिवार, पच्चीस पीस, बारह रुपये हर पीस। कुल तीन सौ रुपये। जोड़ दूँ?" ("Saturday, 25 pieces at ₹12 each. Total ₹300. Shall I add it?")
- Payment: "शनिवार, तीन सौ रुपये मिले। जोड़ दूँ?" ("Saturday, received ₹300. Shall I add it?")
- Deduction: "शनिवार, धागे की कटौती, तीस रुपये। जोड़ दूँ?" ("Saturday, thread deduction ₹30. Shall I add it?")
- Correction: "गुरुवार, धागे की कटौती, तीस रुपये से बीस रुपये। बदल दूँ?" ("Thursday, thread deduction, from ₹30 to ₹20. Shall I change it?")
- Questions:
  - ASK_QTY "कितने पीस?" ("How many pieces?")
  - ASK_RATE "एक पीस का कितना?" ("How much per piece?")
  - ASK_AMOUNT "कितने रुपये?" ("How many rupees?")
  - ASK_TYPE "पीस दिए, पैसे मिले, या कटौती?" ("Pieces delivered, money received, or a deduction?")
  - ASK_DAY "किस दिन की?" ("Which day?")
  - ASK_NEW_AMOUNT "सही रकम कितनी है?" ("What is the correct amount?")
- Committed: "जोड़ दिया। अब बाकी: <amount> रुपये।" ("Added. Balance now ₹<amount>.") For corrections: "बदल दिया। ..." ("Changed. ...")
- Discarded: "ठीक है, नहीं जोड़ा।" ("Okay, not added.")

## 4. Grammar word sets (`voice/grammars.py`)

- **NUM:**
  - Hindi words 1 to 99, including variants (पांच पाँच, छह छः, सत्तर, उनसठ ...), plus सौ हज़ार हजार.
  - Words not in the Vosk vocab are dropped at startup and logged.
- **DAYS:** the 7 day words + आज.
- **DOMAIN:** NUM ∪ DAYS ∪ {पीस रुपये रूपये दिए मिले कटे कटौती धागे धागा के की का कितना बाकी है गलत गलती बदलो बदलना बदलनी ठीक थी था नहीं हाँ हां}.
- **YESNO:** {हाँ हां नहीं}.

Every grammar JSON list ends with `"[unk]"`.

## 5. HTTP API (all JSON unless noted, prefix `/api`)

- `GET /health` returns `{ok, stt: "ready"|"unavailable", tts: "ready"|"unavailable", cloud_voice: "key_not_set"|"configured"}`. `configured` means `SARVAM_API_KEY` is non-empty. Cloud voice is not used in Round 2. Only the status is reported.
- `GET /state?session=` returns **State**.
- `POST /turn` takes multipart fields `session`, plus one of `audio` (file, any browser format, decoded by ffmpeg), `sample_id` (a bundled sample sent through real STT), or `text` (skips STT, for tests and debugging). Returns **Turn**.
- `POST /confirm` takes `{session, proposal_id, answer: "yes"|"no"}` and returns **Turn**. It's the button path, with the same logic as a spoken yes or no.
- `POST /reset` takes `{session?, lang?}` and returns **State**. See §7.
- `POST /mission/compare-opened` takes `{session}` and returns **State**.
- `GET /tts/{key}.wav` returns audio/wav for the language-specific key in §7. The text is registered server-side when a reply is generated.
- `GET /samples?session=` returns `[{id, label_hi, label_en, for_state, url}]` with Telugu labels as specified in §7. The audio and manifests live under `/app/assets/samples/`.
- `GET /parchi?session=` returns **Parchi**.

### Shapes
- **Row:**
  `{id, type, day, day_hi, qty, rate_paise, amount_paise, note, source, amended: null | {old_paise, new_paise}, only_mine: bool}`
- **State:**
  - `session`, `balance_paise`, `rows: Row[]` (seq order)
  - `contractor: {rows: Row[], balance_paise}`
  - `gap: {total_paise, lines: [{kind: "missing"|"amended", row_id, label_hi, label_en, amount_paise}]}`
  - `dialog: {state, prompt_hi, prompt_en, pending: Proposal|null, retries}`
  - `mission: {current: 1..5, steps: [{id, done}]}`, where the step ids are `record_saturday`, `ask_balance`, `find_difference`, `fix_mistake`, and `current = 5` means all done
- **Turn:**
  - `heard: {transcript, grammar_state, source: "audio"|"sample"|"text"}`
  - `parse: {intent, slots}`
  - `reply: {text_hi, text_en, audio_url}`
  - `committed_event_id: string|null`, `already_committed: bool`, `state: State`
- **Parchi:**
  `{session, generated_at, rows: Row[], amendments: [{row_id, day_hi, old_paise, new_paise}], my_balance_paise, contractor_balance_paise, gap: State.gap}`

### Mission completion rules
1. `record_saturday` is done when a non-seed delivery on `sat` exists.
2. `ask_balance` is done when flag `asked_balance_after_sat` is set.
3. `find_difference` is done when flag `compare_opened` is set and step 2 is done.
4. `fix_mistake` is done when a correction event exists.

## 6. Status codes

`/turn` with an undecodable or silent audio file returns 200 with `transcript: ""`, and the re-ask logic applies. It never returns a 500.

## 7. Languages

| Request | Binding behaviour |
|---|---|
| `POST /api/reset` | Body e.g. `{"session":"worker","lang":"te"}`. Body session wins over query session, then default `demo`. An omitted language means `hi`, including an empty body or an old client's `{session}`. Accept exactly `hi` and `te`. An explicit null or unsupported value returns 422 before any write. Reset clears that session's entries, pending proposal and flags, reseeds and persists the chosen language in one transaction. |
| `GET /api/state?session=worker` | Every **State**, including nested `Turn.state`, returns `lang: "hi" \| "te"`. A new session and a database row from before migration default to Hindi. Reload and restart preserve the selection and the current dialog. |
| `POST /api/turn`, `/api/confirm`, `/api/mission/compare-opened` | Resolve the persisted session language. A supplied `lang` outside reset has no effect on the session. Decode speech and samples, parse text, render and speak in that language. Confirm buttons still send `yes` or `no`. The English gloss and all machine-readable ids and paise fields retain their meanings. |
| `GET /api/samples?session=worker` | Omitted session means the current `demo` session. Return only its language manifest. Both languages use the same six ids. For Hindi keep `/assets/samples/{id}.wav`. For Telugu use `/assets/samples/te/{id}.wav`. Posting a sample id resolves it in the session's manifest and passes the file through STT. A missing clip returns 404. |
| `GET /api/health?lang=te` | Per-language probe. Response e.g. `{"ok":true,"lang":"te","stt":"ready","tts":"ready","cloud_voice":"key_not_set"}`. Query `hi` and `te` to obtain both statuses independently. Omitted `lang` reports Hindi. Unsupported language returns 422. This read-only probe never selects a session language. |
| `GET /api/tts/{key}.wav` | Cache identity is `(lang, engine, sha1(UTF-8 text))`. A bare lowercase 40-hex digest encodes the legacy Hindi namespace. The Telugu wire key is `te-` followed by the digest. Resolve only the encoded language, independently of the requesting session. A bad or absent key returns 404. |
| `GET /api/parchi?session=worker` | Return `lang` and the same **Parchi** fields, signed amounts, row order and amendments. The screen and print/PDF render the selected language alongside English, including the payment-unconfirmed statement. |

**Localized fields.** Keep every existing field. A `*_hi` field always contains Hindi. In a Telugu session also return `Row.day_te` (both registers and parchi), `DatedAmendment.day_te`, `GapLine.label_te`, `Dialog.prompt_te`, `Turn.reply.text_te` and `Sample.label_te`. These additional strings are required for Telugu and omitted for Hindi. `*_en` remains the English gloss. `heard.transcript` remains the original recognizer or text input. Row and pending proposal `note` retain their stored meaning (including the seed value `धागा`). Render that known thread note in the session language. Audio speaks only the selected local text.

**Demo invariants.** Both `आज` and `ఈరోజు` / `ఈ రోజు` resolve to `sat`. Both languages follow §1, including the fixed ₹150 contractor register, ₹450 after Saturday, ₹460 after the correction and the ₹310 gap. Changing language starts a fresh run through reset.
