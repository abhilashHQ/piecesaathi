# Telugu feasibility gate

**Verdict: GO.** All six demo phrases were recognised exactly with per-step grammars.

Setup: Piper `te_IN-padmavathi-medium` synthesised each phrase, ffmpeg resampled to 16 kHz mono, and Vosk `vosk-model-small-te-0.42` recognised it twice (open vocabulary, then restricted grammar). Run inside the app image on 2026-11-28. Raw output: [telugu_gate_results.json](telugu_gate_results.json).

| Step | Phrase | Open vocabulary | Grammar | Correct |
|---|---|---|---|---|
| record_qty | ఈరోజు ఇరవై ఐదు పీసులు ఇచ్చాను | ఈ రోజు ఇరవై అయిదు పీసులు ఇచ్చాను | ఈరోజు ఇరవైఐదు పీసులు ఇచ్చాను | yes |
| rate | పన్నెండు రూపాయలు | పన్నెండు రూపాయలు | పన్నెండు రూపాయలు | yes |
| yes | అవును | అవును | అవును | yes |
| ask_balance | ఎంత బాకీ ఉంది | ఎంత బాకీ ఉంది | ఎంత బాకీ ఉంది | yes |
| fix | గురువారం కోత తప్పు | గురువా రం కోత తప్పు | గురువారం కోత తప్పు | yes |
| new_amount | ఇరవై రూపాయలు | ఇరవై రూపాయలు | ఇరవై రూపాయలు | yes |

Findings the parser must handle:
- Grammar mode emits fused compounds (ఇరవైఐదు). Fused forms in the vocabulary: ఇరవైరెండు, ఇరవైనాలుగు, ఇరవైఐదు, ముప్పైమూడు.
- Open mode uses the variant అయిదు for ఐదు and splits some words.
- పీసు is not in the vocabulary; పీస్ and పీసులు are.

Limits: synthetic voice only, and the grammars here were narrower than the final per-state grammars. Real speakers and noise are unmeasured.

Model files: `models/vosk-model-small-te-0.42.zip` (60,544,249 bytes, sha256 3e77b05b..., Apache 2.0 per alphacephei.com) and `models/piper/te_IN-padmavathi-medium.*` (dataset licence CC-BY-4.0 per MODEL_CARD).
