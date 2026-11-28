---
# PieceSaathi (पीस साथी)

A voice ledger in Hindi and Telugu for women who do embroidery at home and get paid by the piece.

Scaler HackOS x Wispr Flow · Build for Bharat · Round 2
Theme · Livelihoods and small business

[[TEAM / BUILDER NAME]]
[[GITHUB_URL]]
[[YOUTUBE_URL]]
[[LIVE_URL (optional)]]

---
# On settlement day, the contractor’s register is often the only organised record.

- A Delhi case study reports irregular work, poor rates and no security of wage payment among home-based embroiderers hired through contractors.
- Our observation is that workers may rely on paper slips and memory for their side of the account.
- To check what she is owed, a worker has to piece together her own record before she can compare it with the register.

Sources · Delhi case study on home-based embroidery workers and PieceSaathi problem framing.

---
# A missing bundle can hide behind a plausible balance.

- In our fictional example, Shabana delivers another bundle on Saturday.
- At settlement, the contractor’s register still shows ₹150 due.
- To question that figure, she needs Saturday’s piece count and rate alongside Thursday’s thread deduction.

Source · PieceSaathi fictional settlement example.

---
# She can keep a ledger by speaking Hindi or Telugu.

- She picks a language on the intro, says how many pieces she delivered, then answers the app’s question about the rate.
- The app reads the entry back in her chosen language and saves it only after she says or taps yes.
- When she corrects a deduction, the ledger keeps the original amount and adds her correction.
- On settlement day she can print a slip showing which entries differ from the contractor’s register.

Source · PieceSaathi prototype, delivery and correction flow.

---
# She can record the handover in the same Hindi she speaks.

- With a cloth bundle in hand at handover, saying what she delivered can be quicker than opening a form.
- She already says the quantities and rates aloud to the contractor, so she can use the same words to record them.
- She can check the arithmetic by listening as the app reads back the piece count, rate and total.
- Workers who find Devanagari slow to type on a phone can enter the same details by speaking Hindi.

Source · PieceSaathi handover scenario and prototype readback.

---
# The demo traces a ₹310 gap to Saturday and Thursday.

- Say “आज पच्चीस पीस दिए” (I delivered 25 pieces today), then “बारह रुपये” (twelve rupees) when asked the rate.
- After the readback of 25 × ₹12 = ₹300, say “हाँ” (yes) to save Saturday’s bundle.
- Ask “कितना बाकी है?” (How much is due?) to hear the new balance, ₹150 + ₹300 = ₹450.
- Open the contractor’s register to see which row is missing, then say “गुरुवार की कटौती गलत है” (Thursday’s deduction is wrong).
- Answer “बीस रुपये” (twenty rupees), then “हाँ” (yes) to confirm the smaller deduction, which raises her balance by ₹30 − ₹20 = ₹10.
- Open the settlement slip to see why her ₹460 exceeds his ₹150 by ₹310 (Saturday’s ₹300 + Thursday’s ₹10).

Source · PieceSaathi guided demo and settlement slip.

---
# She can hear a wrong number before it enters her ledger.

- In a synthetic Hindi voice test, unrestricted recognition heard “40 pieces at ₹12 a piece” as “40 lakh rupees fee.”
- Vosk listens for different words at each step, such as number words when the app asks for the rate.
- In that test, restricted recognition dropped words, so the app could ask again for the missing number.
- She can listen to the amount before confirming, and even a second yes saves the entry only once.

Source · PieceSaathi synthetic speech test and confirmation flow.

---
# I would start with home-based garment and embroidery workers in Delhi.

- Across India, 4.71 million women in agricultural home-based work + 12.48 million in non-agricultural home-based work = 17.19 million.
- The share dependent on another unit for work and market access gives our segment ceiling (17.19 million × 33% ≈ 5.7 million).
- The survey lacked the detail to identify subcontracted piece-rate workers, who are often classified as independent, so the dependent count is likely low.
- Of all women home-based workers, 39% were urban.
- Among women employed in apparel manufacturing, 72.2% worked from home.
- I would start with Hindi-speaking workers in one Delhi garment and embroidery cluster through one worker collective.

Source · WIEGO Statistical Brief 23, based on India’s Periodic Labour Force Survey, 2017-18.

---
# Listening and speaking both work offline after the first build.

- Vosk recognises speech locally using its bundled Hindi (vosk-model-small-hi-0.22) and Telugu (vosk-model-small-te-0.42) models, both Apache 2.0.
- If Vosk fails, the app shows recognition is unavailable and neither the microphone nor the example clips can produce entries by voice.
- Piper’s Hindi voice (hi_IN-pratham-medium) uses a dataset under CC BY-NC-SA 4.0 (non-commercial).
- Piper’s Telugu voice (te_IN-padmavathi-medium) uses a dataset under CC BY 4.0.
- If Piper fails, eSpeak NG (GPL-3.0) can still speak Hindi, and the screen shows replies in either language.
- A phone or browser and hosting are the main costs because offline speech needs no API key and carries no per-minute charge.

Sources · Vosk model licences, Piper Hindi and Telugu model cards, eSpeak NG licence and PieceSaathi prototype.

---
# A commercial launch would need a replacement for the Hindi Piper voice.

- Before commercial use, I would replace the Piper voice with a commercially licensed Hindi voice, such as Sarvam’s Bulbul under its paid terms.
- The Telugu Padmavathi dataset licence permits commercial use with attribution.
- Sarvam’s published prices were about ₹30 per audio hour for recognition and about ₹30 per 10,000 characters for Bulbul v3 speech.
- Our server handles recognition and speech synthesis without an API key, so we pay for server capacity with no per-minute speech fee.
- If cloud prices rise or service stops, I would keep Vosk for input and use the offline eSpeak NG fallback for replies.

Sources · Piper Hindi and Telugu model cards, Sarvam AI pricing (November 2026) and PieceSaathi prototype.

---
# Accuracy on workers’ own voices is still unknown.

- Telugu testing used synthetic clips only, with 6 of 6 gate phrases matching after normalisation under narrow per-step word lists.
- The Telugu copy has yet to be reviewed by a native speaker.
- The Hindi example clips also use a synthetic voice.
- Accuracy on real voices, across accents and in background noise, has not yet been measured.
- Shabana is a fictional example user.
- Before any pilot claims, I would measure recognition accuracy by comparing each worker’s spoken quantities and rates with the app’s transcript.

Sources · PieceSaathi Telugu feasibility gate, prototype test conditions and fictional demo.

---
# I would recruit through one Delhi worker collective.

- I would approach an organiser at a collective serving home-based garment and embroidery workers and ask to observe a settlement session.
- If invited, I would run supervised sessions with a handful of workers, each using her own record.
- I would measure whether a worker can find and explain a mismatch in her own record unaided.
- I would note where she needed a prompt, revise that step and ask the organiser to run the same exercise with another group.
- If workers could do it unaided, I would ask the collective’s organisers to introduce the ledger at their other settlement meetings.

---
# In the next round, I would let workers track a partly accepted bundle.

- I would test a delivery where the contractor accepts part of a bundle and carries the rest forward as pending.
- I would let a worker change the rate by design and keep separate records for different contractors.
- I would replace synthetic prompts with human-recorded Hindi prompts.
- I would build an installable Android progressive web app and study recognition accuracy with real workers across accents and background noise.
