# PieceSaathi story

Shabana is a **fictional example**. Label her that way wherever she appears (the strip, the video, any caption next to `avatar.svg`). She reads fine. The point of the story is that two registers can disagree even when everyone reads perfectly, and she ends up with a record of her own.

Numbers are fixed by `docs/SPEC.md`: Mon 40 × ₹12 = ₹480, Wed ₹300 cash, Thu ₹30 thread deduction, contractor says ₹150 due, Saturday bundle 25 × ₹12 = ₹300 not counted, she remembers the thread as ₹20.

## (a) Website backstory strip

Four beats, left to right. Hindi first, English gloss under it in `muted`. Suggested art per beat in brackets.

1. **शबाना घर पर ज़री का काम करती है। पैसे पीस के हिसाब से मिलते हैं।**
   Shabana does zari embroidery at home. She is paid by the piece.
   `[story/01-work.svg]` Caption chip: "शबाना · काल्पनिक उदाहरण / Shabana · a fictional example"

2. **सोमवार 40 पीस, ₹12 पीस। बुधवार ₹300 मिले। गुरुवार धागे के ₹30 कटे।**
   Monday 40 pieces at ₹12. Wednesday ₹300 received. Thursday ₹30 cut for thread.
   `[story/02-slips.svg]`

3. **आज शनिवार, हिसाब का दिन। ठेकेदार का रजिस्टर कहता है: ₹150 बाकी।**
   Saturday is settlement day. The contractor's register says ₹150 is due.
   `[story/03-registers.svg]`

4. **पर आज उसने 25 पीस और दिए। क्या शनिवार का बंडल जुड़ा है?**
   But she delivered 25 more pieces today. Has Saturday's bundle been added?
   `[story/04-voice.svg]` This beat sits right above the mic, so the question hands straight to step 1.

## (b) 20-second intro voiceover

Hindi is what the speaker says (numbers spoken as words). The on-screen subtitle shows the Hindi with digits plus the English line, burned in. Frame numbers are at 30 fps and match `video/src/captions.ts`.

| # | Time | Scene | Hindi (spoken) | English subtitle |
|---|---|---|---|---|
| 1 | 0.2 – 3.9 s | 01 work | ये शबाना है। पूर्वी दिल्ली में घर पर ज़री का काम करती है। | This is Shabana, a fictional example. She does zari embroidery at home in East Delhi. |
| 2 | 4.1 – 6.5 s | 02 slips, Monday slip lands | पैसे पीस के हिसाब से मिलते हैं। सोमवार: चालीस पीस, बारह रुपये पीस। | She is paid per piece. Monday: 40 pieces at ₹12 each. |
| 3 | 6.7 – 9.1 s | 02 slips, notes then thread slip land | बुधवार तीन सौ नकद मिले। गुरुवार धागे के तीस कटे। | Wednesday: ₹300 in cash. Thursday: ₹30 cut for thread. |
| 4 | 9.4 – 12.5 s | 03 registers slide in, ₹150 pulses | आज शनिवार है। ठेकेदार के रजिस्टर में बाकी: एक सौ पचास। | Today is Saturday. The contractor's register says ₹150 is due. |
| 5 | 12.7 – 16.5 s | Saturday slip (25 × 12 = ₹300) drops in with a "?" | पर आज उसने पच्चीस पीस और दिए। क्या शनिवार का बंडल जुड़ा है? | But she delivered 25 more pieces today. Has Saturday's bundle been added? |
| 6 | 16.6 – 20.0 s | End card | आज हिसाब का दिन है। | Today is settlement day. |

Line 6 is the end card text itself, so it has no separate subtitle box. Read it warm and level, like a neighbour telling you about her week. No sad music, no sigh before "₹150".

## (c) Art direction

Flat, warm, hand-made illustration in the palette from `tokens.json`: indigo (`#2E3F8F`) for her dupatta, her own khata and anything that belongs to her; marigold (`#E8921E`) for her kameez, the current step and the Saturday bundle; zari gold (`#B98B2E`) only as thread, borders, dotted stitching and small ornaments; madder red (`#B8432C`) is kept for the contractor's register and its ₹150, so "their number" always reads in one colour and "her record" in another. Backgrounds are off-white paper, a lime-washed wall or a plain wooden table, with a faint paper grain (an SVG `feTurbulence` filter, no rasters). No outlines on shapes, ink-coloured lines only for small details like eyes, stitches and ruled lines; every figure is built from simple, symmetrical shapes so nothing looks anatomically off at small sizes. Her expressions are calm and capable: absorbed in her work, then speaking straight into the phone. All text inside the art is set in Mukta and converted to outlines, so it renders identically everywhere; headlines in the UI and video use Tiro Devanagari Hindi. No logos, no real currency artwork (the notes are generic green ₹100 slips), nothing that looks like a real organisation's material.

## Files

- `design/story/01-work.svg`, `02-slips.svg`, `03-registers.svg`, `04-voice.svg`: 800 × 500, built files, text already outlined, safe to `<img>` directly.
- `design/story/avatar.svg`: 256 × 256 circle crop.
- `design/story/src/`: editable sources with live `<text>`. After editing, run `npm run build-art` in `video/` to regenerate the built files.
