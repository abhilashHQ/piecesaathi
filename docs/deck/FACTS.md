# Facts sheet for the PieceSaathi deck

This is the ONLY source of numbers and factual claims for the deck. If a claim is not here, it does not go in the deck.

Status markers:
- **VERIFIED:** checked against the primary source.
- **DERIVED:** arithmetic on verified numbers. Show the arithmetic on the slide.
- **PRODUCT:** measured on our own prototype.

## A. Market and users

Source: Raveendran, G. (2020). *Home-Based Workers in India: A Statistical Profile.* WIEGO Statistical Brief No. 23, based on India's Periodic Labour Force Survey 2017-18. https://www.wiego.org/research-library-publications/home-based-workers-india-statistical-profile/

| # | Fact | Status |
|---|---|---|
| A1 | India had **41.85 million** home-based workers in 2017-18, which is 9% of total employment. | VERIFIED (p.1, Table 1) |
| A2 | **12.48 million** women did non-agricultural home-based work in 2017-18, which is 22% of women's non-agricultural employment. | VERIFIED (p.2, Table 1) |
| A3 | 4.71 million women did agricultural home-based work in 2017-18. | VERIFIED (p.2) |
| A4 | Women home-based workers in total ≈ 4.71 + 12.48 = **17.19 million**. | DERIVED from A2 + A3 |
| A5 | **33%** of women home-based workers were "dependent" workers in 2017-18. Dependent means employees, contributing family workers or sub-contracted piece-rate workers, who rely on another unit for the work and for access to the market. | VERIFIED (p.3, Table 3, Box 2) |
| A6 | 33% × 17.19 million ≈ **5.7 million** dependent women home-based workers. This is our addressable segment ceiling. | DERIVED from A4, A5 |
| A7 | The survey **did not capture** the information needed to identify sub-contracted piece-rate homeworkers, and such workers are "often misclassified as independent". So the dependent count is likely an undercount. | VERIFIED (Box 2) |
| A8 | **39%** of women home-based workers were urban in 2017-18, up from 24% in 2004-05. | VERIFIED (p.3, Table 2) |
| A9 | In 2017-18, **72.2%** of women employed in wearing-apparel manufacturing in India were home-based. For textiles it was 69.3%. | VERIFIED (Table 6) |
| A10 | Wearing apparel and textiles are the two largest manufacturing sub-groups of home-based work, at 10% and 9% of home-based manufacturing workers. | VERIFIED (p.5) |

Sizing rule: present it as a funnel. 17.19M women home-based workers → about 5.7M dependent → beachhead: one urban garment and embroidery cluster through one worker collective. Do not invent rupee market sizes, adoption rates or revenue projections.

## B. The problem (qualitative, attributed)

| # | Fact | Status |
|---|---|---|
| B1 | Embroidery homeworkers in Delhi working through contractors face "irregular work, poor rates, and no security of wage payment" (case study on Delhi home-based embroidery workers). | VERIFIED as a search excerpt only. Quote it only as "a Delhi case study reports...", without a page number. |
| B2 | Piece rates for embroidery homeworkers have no uniform calculation method (Bishnoi and Kapoor, 2020, *Research Journal of Textile and Apparel*). | VERIFIED as an abstract excerpt only. **Do NOT** use the earnings rupee figures from that paper. |
| B3 | Paper slips, memory and the contractor's register are the records that exist. The contractor's register is often the only organised one. | Product framing from Round 1. Phrase it as our observation, not a statistic. |

## C. Product (what actually exists and was tested)

| # | Fact | Status |
|---|---|---|
| C1 | Runs with one command (`docker compose up`), with no API keys and no internet after the first build. | PRODUCT |
| C2 | Offline Hindi speech recognition (Vosk small Hindi model), with a restricted word list per dialog step. | PRODUCT |
| C3 | In our test, open recognition heard "चालीस पीस दिए बारह रुपये पीस" (40 pieces delivered, ₹12 a piece) as "चालीस लाख रुपये फीस" (40 lakh rupees fee). With restricted word lists, errors became dropped words that the app re-asks. The test used a synthetic Hindi voice. | PRODUCT |
| C4 | Every entry is read back in Hindi and saved only after an explicit हाँ (yes), spoken or tapped. A double yes saves once. | PRODUCT |
| C5 | Corrections never overwrite. The ledger is event-sourced, so the settlement slip shows the amendment history. | PRODUCT |
| C6 | Demo numbers: contractor register ₹150. Her record ₹460. Gap ₹310 = ₹300 for Saturday's bundle of 25 pieces at ₹12 that's missing from his register, plus ₹10 for a thread deduction she corrected from ₹30 to ₹20. | PRODUCT |
| C7 | 241 automated backend tests pass on the host, including the judge path through the text API. The Telugu bundled-audio test is skipped on this host. | PRODUCT (`python -m pytest -q`) |
| C8 | Example clips are a **synthetic** Hindi voice. Accuracy on real voices, accents and noise is **not yet measured**. | PRODUCT, a limitation that must be stated |
| C9 | Shabana is a **fictional example** user. | PRODUCT, must be stated |
| C10 | Telugu speech runs offline with the bundled small Vosk Telugu model and Piper Padmavathi voice. The intro selects Hindi or Telugu for the session, including entry readbacks. | PRODUCT (`Dockerfile`, [language contract](../CONTRACT.md#7-languages)) |
| C11 | The Telugu gate recognised 6 of 6 synthetic demo phrases exactly after normalising the fused quantity form, using narrow per-step grammars. | PRODUCT ([gate report](../research/telugu_gate.md), [raw results](../research/telugu_gate_results.json)) |
| C12 | Telugu speech testing has used synthetic clips only, and the Telugu copy has yet to be reviewed by a native speaker. | PRODUCT ([gate limits](../research/telugu_gate.md), [native review pending](../I18N_DESIGN.md#8-verification-for-implementation)) |

## D. Dependencies, cost and risk

| # | Fact | Status |
|---|---|---|
| D1 | Vosk Hindi model `vosk-model-small-hi-0.22`: Apache 2.0, free, runs offline, vendored in the repo. | VERIFIED |
| D2 | Piper Hindi voice `hi_IN-pratham-medium`: free and offline, but the dataset licence is **CC BY-NC-SA 4.0 (non-commercial)**. A commercial launch needs a commercially licensed voice. | VERIFIED (MODEL_CARD) |
| D3 | eSpeak NG (GPL-3.0) is the fallback voice. | VERIFIED |
| D4 | Sarvam AI is an optional future cloud upgrade. Speech-to-text costs about ₹30 per hour of audio and text-to-speech (Bulbul v3) about ₹30 per 10,000 characters, per Sarvam's pricing page, Nov 2026. It isn't used in the prototype. | VERIFIED (pricing page via search) |
| D5 | Because the core runs offline, there is no per-minute voice cost. The main costs are a phone or browser and our hosting. | PRODUCT |
| D6 | Piper Telugu voice `te_IN-padmavathi-medium` runs offline. Its dataset licence is **CC BY 4.0**, which permits commercial use with attribution. | VERIFIED ([model card](../../models/piper/te_IN-padmavathi-medium.MODEL_CARD), [licence](https://creativecommons.org/licenses/by/4.0/)) |
| D7 | Vosk Telugu model `vosk-model-small-te-0.42` is free, runs offline, is vendored in the repo and is licensed under **Apache 2.0**. | VERIFIED ([Vosk model list](https://alphacephei.com/vosk/models), [bundled licence](../../models/vosk-model-small-te-0.42.LICENSE)) |

## E. Things you must NOT claim
- Any partnership, pilot, LOI, user interview or quote. **None has happened.**
- Any accuracy percentage. **None has been measured on real voices.**
- Telugu recognition accuracy on real voices. The gate used synthetic clips only.
- Support for other Indian languages beyond Hindi and Telugu.
- That SEWA or any organisation is involved. You may name worker collectives such as SEWA only as **a type of channel we plan to approach**.
- Revenue, pricing, funding or user-count projections stated as facts.
- That Shabana is real.
