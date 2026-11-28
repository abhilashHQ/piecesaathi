# Telugu copy review

I reviewed the Telugu UI, spoken replies and mock fixtures against their English glosses. This is a model review. A native Telugu-speaking pieceworker has yet to assess the wording or hear the revised Piper prompts.

I used **లెక్కల చీటీ** for the settlement slip, **కాంట్రాక్టర్ రిజిస్టర్** for the contractor’s register, **బాకీ** for balance due, **కోత** for a deduction, **పీసుల కూలి** for piecework earnings and **అందిన డబ్బు** for cash received. **ఇచ్చిన పీసులు** describes the pieces delivered.

## Copy changes

UI keys are in `frontend/src/i18n.ts`. Spoken keys are in `backend/app/nlu/lang/te.py`. Braces stand for values supplied at runtime.

| Location | Before | After | Reason |
| --- | --- | --- | --- |
| `action.replay` | పరిచయం మళ్ళీ | పరిచయం మళ్లీ చూడండి | Makes replay a polite action. |
| `action.reset` | మళ్ళీ మొదలు | డెమో మళ్లీ మొదలుపెట్టండి | Names what restarts. |
| `action.parchi`, `parchi.title` | లెక్కల స్లిప్ | లెక్కల చీటీ | Uses one familiar name for the paper slip. |
| `intro.fiction` | షబానా · కల్పిత ఉదాహరణ | షబానా ఒక కల్పిత పాత్ర | Identifies the person in the story as fictional. |
| `flow.2` | తిరిగి చెప్పింది | యాప్ చదివి వినిపిస్తుంది | Identifies who reads the entry aloud. |
| `flow.3` | అవును | అవును అనండి | Invites the user to speak. |
| `flow.4` | సేవ్ | సేవ్ అయింది | Marks a completed save. |
| `mini.1` | పీసులు చెప్పండి | శనివారం ఎన్ని పీసులు ఇచ్చారో చెప్పండి | Asks politely for Saturday’s delivered quantity. |
| `step.record_saturday.title` | శనివారం పీసులు చెప్పండి | శనివారం ఎన్ని పీసులు ఇచ్చారో చెప్పండి | Asks politely for Saturday’s delivered quantity. |
| `mini.2`, `step.ask_balance.title` | బాకీ అడగండి | బాకీ ఎంతో అడగండి | Asks for the amount due. |
| `intro.1.head` | షబానా ఇంట్లో జరీ ఎంబ్రాయిడరీ చేస్తుంది. | షబానా ఇంట్లో జరీతో కుట్టుపని చేస్తుంది. | Uses a familiar expression for embroidery and retains the zari detail. |
| `intro.2.head` | లెక్కల రోజున కాంట్రాక్టర్ రిజిస్టర్ మాత్రమే సరైన రికార్డుగా ఉంటుంది. | లెక్కలు చూసే రోజున చాలాసార్లు కాంట్రాక్టర్ రిజిస్టర్‌లోనే లెక్కలు వరుసగా రాసి ఉంటాయి. | Describes how the register is kept. The gloss makes no claim about accuracy. |
| `intro.3.head` | ఆమె తెలుగులో మాట్లాడుతుంది. ప్రతి ఎంట్రీ తిరిగి చదివి వినిపిస్తారు, అవును అన్నాకే సేవ్ అవుతుంది. | ఆమె తెలుగులో చెబుతుంది. యాప్ ప్రతి లెక్కా చదివి వినిపిస్తుంది. ఆమె అవును అన్నాకే సేవ్ చేస్తుంది. | Makes Shabana’s confirmation and the app’s actions explicit. |
| `intro.4.head` | ఫోన్ వైపు చూడండి. మాట్లాడండి, లేదా తెలుగు ఉదాహరణ వినండి. | ఫోన్ చూడండి. మైక్‌లో చెప్పండి లేదా తెలుగు ఉదాహరణను వినండి. | Names the two actions the worker can take. |
| `intro.5.head` | కాంట్రాక్టర్ ₹150 బాకీ అంటున్నాడు. శనివారం పీసులు చేరాయా? | షబానాకు ₹150 బాకీ ఉందని కాంట్రాక్టర్ అంటున్నాడు. శనివారం ఇచ్చిన పీసులు లెక్కలో ఉన్నాయా? | Identifies who is owed and asks whether the pieces were counted. |
| `phone.title` | నా లెక్క | ఈ వారం నా లెక్క | Restores the weekly time frame. |
| `phone.due` | బాకీ | నాకు రావాల్సిన బాకీ | Makes clear who should receive the money. |
| `mic.sending` | వింటున్నాను… | మీ మాటల్ని గుర్తిస్తోంది… | Describes processing after recording ends. |
| `mic.unavailable` | ఇక్కడ మైక్ పనిచేయదు | ఇక్కడ మైక్ పనిచేయదు. తెలుగు ఉదాహరణ వాడండి. | Gives the available fallback. |
| `mic.caption` | నొక్కి పట్టుకుని మాట్లాడండి | నొక్కి పట్టుకుని మాట్లాడండి. లేదా ఒకసారి నొక్కి మాట్లాడి, మళ్లీ నొక్కి ఆపండి. | Explains both supported gestures. |
| `issue.insecure` | ఈ పేజీ సురక్షితమైనది (https లేదా localhost) కాదు, అందుకే మైక్ తెరవదు. | ఈ పేజీని https లేదా localhost ద్వారా తెరిస్తే మైక్ వాడొచ్చు. ఇక్కడ తెలుగు ఉదాహరణ వాడండి. అందులోని మాటల్ని కూడా యాప్ అలాగే గుర్తిస్తుంది. | Explains how to enable the mic and how the example works. |
| `issue.unsupported` | ఈ బ్రౌజర్ గొంతు రికార్డ్ చేయలేదు. | ఈ బ్రౌజర్‌లో మీ మాటల్ని రికార్డ్ చేయడం కుదరదు. తెలుగు ఉదాహరణ వాడండి. అందులోని మాటల్ని కూడా యాప్ అలాగే గుర్తిస్తుంది. | Names what the browser records and gives the same-recogniser fallback. |
| `issue.denied` | మైక్ అనుమతి ఇవ్వలేదు. | మైక్ వాడటానికి అనుమతి రాలేదు. అడ్రస్ బార్‌లో అనుమతి ఇచ్చి మళ్లీ ప్రయత్నించండి. లేదా తెలుగు ఉదాహరణ వాడండి. | Gives both recovery options without assigning blame. |
| `issue.no-device` | మైక్ కనిపించలేదు. | మైక్ దొరకలేదు. తెలుగు ఉదాహరణ వాడండి. | Gives a usable next step when no mic is found. |
| `issue.error` | మైక్ ప్రారంభం కాలేదు. | మైక్ ఆన్ కాలేదు. మళ్లీ ప్రయత్నించండి లేదా తెలుగు ఉదాహరణ వాడండి. | Uses familiar wording and gives both recovery options. |
| `talk.heard` | ఇది ఏమి విన్నది? | యాప్ ఏం వింది? | Uses the spoken question form and identifies the listener. |
| `cmp.open` | కాంట్రాక్టర్ రిజిస్టర్ చూడండి | కాంట్రాక్టర్ రిజిస్టర్‌తో పోల్చండి | Names the comparison action. |
| `cmp.mine` | నా లెక్క | ఆమె లెక్క | Matches the third-person column heading. |
| `cmp.missing` | రాయలేదు | రిజిస్టర్‌లో లేదు | Locates the missing entry without attributing fault. |
| `step.find_difference.do` | కాంట్రాక్టర్ రిజిస్టర్ తెరవండి | కింద కాంట్రాక్టర్ రిజిస్టర్ తెరిచి ఆమె లెక్కతో పోల్చండి. | Includes the second half of the instruction. |
| `payoff.kicker` | నాలుగు అడుగులూ పూర్తయ్యాయి | నాలుగు పనులూ పూర్తయ్యాయి | Uses the ordinary word for the four tasks. |
| `payoff.title` | నా లెక్క {mine}, రిజిస్టర్ {theirs}. {gap} తేడా అర్థమైంది | షబానా లెక్కలో {mine}, కాంట్రాక్టర్ రిజిస్టర్‌లో {theirs}. {gap} తేడా ఎందుకొచ్చిందో తెలిసింది. | Identifies both records and preserves the explained difference. |
| `payoff.open` | లెక్కల స్లిప్ తెరవండి | లెక్కల చీటీ తెరవండి | Matches the slip title. |
| `row.delivery` | పీసుల కూలి | ఇచ్చిన పీసులు | The fallback row describes a delivery. The earnings category has its own label. |
| `parchi.loading` | స్లిప్ తయారవుతోంది | లెక్కల చీటీ తయారవుతోంది | Matches the slip title. |
| `parchi.back` | వెనక్కి | నా లెక్కకు తిరిగి వెళ్లండి | Names the destination. |
| `parchi.print` | ప్రింట్ / PDF | ప్రింట్ చేయండి / PDFగా సేవ్ చేయండి | Spells out both print-dialog actions. |
| `parchi.meta` | షబానా (కల్పిత ఉదాహరణ) · ఈ వారం లెక్క | షబానా (కల్పిత పాత్ర) · ఈ వారం లెక్క | Uses the same fictional-character label as the intro. |
| `parchi.stamp` | చెల్లింపు ఇంకా నిర్ధారణ కాలేదు | డబ్బు చెల్లించారో లేదో ఇంకా తేలలేదు | States precisely what is unconfirmed. |
| `parchi.th.entry` | లెక్క | వివరం | Distinguishes the entry description from its amount. |
| `parchi.amends` | మార్పుల రికార్డు | లెక్కలో చేసిన మార్పులు | Describes the changes in everyday words. |
| `parchi.theirs` | కాంట్రాక్టర్ రిజిస్టర్‌లో | కాంట్రాక్టర్ రిజిస్టర్‌లో బాకీ | Identifies the figure being compared. |
| `parchi.changed` | మీరు ఏమి మార్చారు | మీరు ఏం మార్చారు? | Uses the everyday question form. |
| `parchi.corrected` | {day} ఎంట్రీ {old} నుంచి {new}కి మార్చారు | {day} లెక్క సరిచేశారు. పాత మొత్తం {old}, కొత్త మొత్తం {new}. | Labels the two amounts and avoids attaching a fixed case ending to a variable number. |
| `parchi.balance` | లెక్క {c} నుంచి {m}కి మారింది. | కాంట్రాక్టర్ రిజిస్టర్‌లో బాకీ {c}. ఆమె లెక్కలో బాకీ {m}. తేడాలో ప్రతి రూపాయికీ ఏ రోజు లెక్క కారణమో లెక్కల చీటీలో ఉంది. | Identifies both balances and explains how to trace the difference by date. |
| `parchi.foot` | ఈ స్లిప్ నా సొంత రికార్డు ప్రకారం ఉంది. దయచేసి కాంట్రాక్టర్‌తో కలిసి సరిచూడండి. | ఈ లెక్కల చీటీలో ఉన్నది షబానా చెప్పిన లెక్క. బాకీ ఎంతో కాంట్రాక్టర్‌తో కలిసి చూసుకోండి. డబ్బు చెల్లించారో లేదో ఇంకా తేలలేదు. | Restores the slip’s purpose and the payment uncertainty in the worker’s language. |
| `TEMPLATES.delivery` | {day}, {qty} పీసులు. ఒక్కో పీస్‌కి {rate}. మొత్తం {amount}. లెక్కలో చేర్చనా? | {day} ఇచ్చిన పీసులు {qty}. పీసుకు {rate}. మొత్తం {amount}. లెక్కలో చేర్చనా? | Puts the count after the noun so even one piece reads naturally. Uses the inflected per-piece rate. |
| `TEMPLATES.ASK_RATE` | ఒక్కో పీస్‌కి ఎంత? | పీసుకు ఎంత? | Uses a short spoken rate question. |
| `TEMPLATES.ASK_QTY` | ఎన్ని పీసులు? | ఎన్ని పీసులు ఇచ్చారు? | Asks politely about pieces actually delivered. |
| `TEMPLATES.payment` | {day}, {amount} వచ్చాయి. లెక్కలో చేర్చనా? | {day} అందిన డబ్బు {amount}. లెక్కలో చేర్చనా? | Uses the cash-received label from the ledger. The amount stands on its own. |
| `TEMPLATES.payment_singular` | {day}, {amount} వచ్చింది. లెక్కలో చేర్చనా? | {day} అందిన డబ్బు {amount}. లెక్కలో చేర్చనా? | The same wording also works for one rupee. |
| `TEMPLATES.correction` | {day}, {entry}. ముందు {old}. {new_change_to} మార్చనా? | {day} లెక్కలో {entry} {old} అని ఉంది. {new_change_to} మార్చనా? | Reads the recorded amount first and asks permission to change it. |
| `TEMPLATES.balance` | పనికి వచ్చిన మొత్తం {work}. అందిన డబ్బు {received}. కోత {deducted}. ఇంకా రావాల్సింది {balance}. | పీసుల కూలి {work}. అందిన డబ్బు {received}. కోత {deducted}. బాకీ {balance}. | Distinguishes wages earned from cash received and uses the ledger’s balance label. |
| `TEMPLATES.balance_negative` | పనికి వచ్చిన మొత్తం {work}. అందిన డబ్బు {received}. కోత {deducted}. బాకీ {balance}. | పీసుల కూలి {work}. అందిన డబ్బు {received}. కోత {deducted}. బాకీ {balance}. | Uses the same category names for a negative balance. |
| `TEMPLATES.retry_hint` | కింద ఉన్న బటన్లు కూడా నొక్కవచ్చు. | కింద ఉన్న బటన్లు కూడా వాడొచ్చు. | Offers the buttons in spoken Telugu. |
| `TEMPLATES.example_3` | రెండు లెక్కలూ తెరిచి చూడండి. | రెండు లెక్కలూ తెరిచి పోల్చండి. | Includes the comparison in the English prompt. |

I applied the corresponding wording to the mock rate prompt, delivery, payment, correction, balance and retry replies in `frontend/src/mock.ts`. I updated only the affected expected strings in `backend/tests/test_te_machine.py` and `backend/tests/test_acceptance_te.py`.

## Wording I kept for native review

- **దారం కోసం కోత**. The label clearly connects the deduction to thread and works in both registers. I’m unsure which wording local workers use for a thread charge.
- **పీసుల కూలి**. It identifies earnings by the piece. I’m unsure whether workers in this trade use a different name for that subtotal.
- **అందిన డబ్బు**. It works as a compact heading and distinguishes cash actually received from earned wages. I’d check how it sounds when read aloud.
- **గురువారం కోత తప్పు**. It sounds clipped as a full sentence, but it is the recorded correction command. I preserved it and the other five verified sample sentences exactly.

## Verification

- `backend` ran `python -m pytest -q`. The first run hit a Windows permission error in pytest’s shared temp directory. With a fresh `--basetemp` supplied through `PYTEST_ADDOPTS`, the same command returned **241 passed, 1 skipped, 1 warning**. The host has neither Vosk nor FFmpeg, so pytest skipped the real Telugu audio acceptance test. The warning was a Starlette test-client deprecation.
- `frontend` ran `npx tsc --noEmit -p tsconfig.json`. It exited 0 with no output.
- An inline Python check matched all six clip sentences across the recorded gate, sample builder, UI suggestions and mock. It also rendered a one-piece delivery, a one-rupee payment and the demo balance and found no digits, currency symbols or unresolved placeholders in those spoken replies.
- I compared the five edited source and test files with their pre-edit contents. All changes were the intended copy or exact expectations. The English glosses, recogniser grammar and sample inputs matched their originals. I found no em dashes in the added lines.
- The existing formatter emits digits for negative values and for values above 99,999. Those spoken edge cases remain unresolved under the restriction on number-code edits.
