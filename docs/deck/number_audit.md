# PieceSaathi number audit

I checked every numeric occurrence in the headless Chrome PDF as extracted with Poppler, in slide order. Repeats count separately. Each model or licence version, price, percentage, comma-grouped quantity and year range counts as one occurrence.

| Slide | Numbers in reading order | FACTS.md rows | Meaning |
|---|---|---|---|
| 1 | None | | |
| 2 | None | | |
| 3 | ₹150 | C6 | Contractor register balance. |
| 4 | None | | |
| 5 | None | | |
| 6 | ₹310 | C6 | Gap in headline. |
| 6 | 25, 25, ₹12, ₹300 | C6 | Saturday quantity, repeated in the readback, and its rate and subtotal. |
| 6 | ₹150, ₹300, ₹450 | C6 | Seed balance plus the Saturday subtotal gives the balance after delivery. |
| 6 | ₹30, ₹20, ₹10 | C6 | Old and new deductions give the correction difference. |
| 6 | ₹460, ₹150, ₹310, ₹300, ₹10 | C6 | Final worker and contractor balances, total gap and the two amounts it reconciles. |
| 7 | 40, ₹12, 40 | C3 | Synthetic Hindi test input quantity and rate, then the erroneous transcript in lakh. |
| 8 | 4.71, 12.48, 17.19 | A3, A2, A4 | Agricultural and non-agricultural counts add to the total, in millions. |
| 8 | 17.19, 33%, 5.7 | A4, A5, A6 | Total in millions times the dependent share gives the rounded segment ceiling. |
| 8 | 39%, 72.2% | A8, A9 | Urban share and home-based share of women employed in apparel manufacturing. |
| 8 | 23, 2017-18 | A2, A8, A9 | WIEGO brief number and survey period, from the common source in section A. |
| 9 | 0.22, 0.42, 2.0 | D1, D7 | Hindi model version, Telugu model version and their shared Apache licence version. |
| 9 | 4.0, 4.0, 3.0 | D2, D6, D3 | Hindi and Telugu Piper dataset licence versions, followed by the eSpeak NG licence version. |
| 10 | ₹30, ₹30, 10,000, 3, 2026 | D4 | Sarvam recognition price, speech price, character block size, Bulbul version and pricing year. |
| 11 | 6, 6 | C11 | Matched and tested phrase counts for the synthetic Telugu gate after normalisation. |
| 12 | None | | |
| 13 | None | | |

All 43 numeric occurrences map to a facts row. The spoken demo quantities (twenty-five pieces, twelve rupees and twenty rupees) also match C6. The second yes saving once is C4. The first-build condition is C1. The Delhi cluster and collective counts are proposed scope from section A, and the roadmap describes planned work.

## Rubric coverage

| Required item from [SPEC.md](../SPEC.md#7-pitch-deck-outline-only-text-is-read-so-write-it-as-text) | Slides |
|---|---|
| Problem and existing records | 2, 3 |
| Solution and demo | 4, 5, 6, 7 |
| Users and market | 8 |
| Dependencies, costs and risks | 7, 9, 10, 11 |
| Go-to-market and pilot metric | 12 |
| Next-round roadmap | 13 |

**Event label.** The title slide numeral 2 in "Round 2" is the hackathon round name from the submission brief, not a factual claim.
