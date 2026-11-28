import type {
  Api,
  DayId,
  Dialog,
  EventType,
  Gap,
  Health,
  MissionStepId,
  Parchi,
  Proposal,
  Row,
  Sample,
  State,
  Turn,
  TurnInput,
} from "./api";
import { dayInfo } from "./format";
import type { Lang } from "./i18n";

interface MockEvent {
  id: string;
  type: EventType;
  day: DayId;
  qty: number | null;
  rate_paise: number | null;
  amount_paise: number;
  note: string | null;
  target_id: string | null;
  old_amount_paise: number | null;
  new_amount_paise: number | null;
  confirmation_id: string | null;
  source: "seed" | "voice" | "button" | "text";
}

interface MockSession {
  lang?: Lang;
  events: MockEvent[];
  dialog: Dialog;
  flags: { asked_balance_after_sat: boolean; compare_opened: boolean };
}

interface L3 {
  hi: string;
  te: string;
  en: string;
}

const STORE_KEY = "piecesaathi.mock.v1";
const STEPS: MissionStepId[] = ["record_saturday", "ask_balance", "find_difference", "fix_mistake"];

const SEED: MockEvent[] = [
  ev("seed-1", "delivery", "mon", { qty: 40, rate_paise: 1200, amount_paise: 48000 }),
  ev("seed-2", "payment", "wed", { amount_paise: 30000 }),
  ev("seed-3", "deduction", "thu", { amount_paise: 3000, note: "धागा" }),
];

const IDLE_PROMPT: L3 = { hi: "बोलिए, मैं सुन रही हूँ।", te: "మీ లెక్క చెప్పండి.", en: "Speak, I'm listening." };

const SAMPLE_DEFS: { id: string; hi: string; te: string; en: string; for_state: Sample["for_state"] }[] = [
  { id: "sat_qty", hi: "पच्चीस पीस दिए", te: "ఈరోజు ఇరవై ఐదు పీసులు ఇచ్చాను", en: "I delivered 25 pieces", for_state: "IDLE" },
  { id: "rate", hi: "बारह रुपये", te: "పన్నెండు రూపాయలు", en: "Twelve rupees", for_state: "ASK_RATE" },
  { id: "yes", hi: "हाँ", te: "అవును", en: "Yes", for_state: "CONFIRM" },
  { id: "ask_balance", hi: "कितना बाकी है", te: "ఎంత బాకీ ఉంది", en: "How much is due?", for_state: "IDLE" },
  { id: "fix", hi: "गुरुवार की कटौती गलत है", te: "గురువారం కోత తప్పు", en: "Thursday's deduction is wrong", for_state: "IDLE" },
  { id: "new_amount", hi: "बीस रुपये", te: "ఇరవై రూపాయలు", en: "Twenty rupees", for_state: "ASK_NEW_AMOUNT" },
];

function samplesFor(lang: Lang): Sample[] {
  return SAMPLE_DEFS.map((d) =>
    lang === "te"
      ? { id: d.id, label_hi: d.hi, label_te: d.te, label_en: d.en, for_state: d.for_state, url: `/assets/samples/te/${d.id}.wav` }
      : { id: d.id, label_hi: d.hi, label_en: d.en, for_state: d.for_state, url: `/assets/samples/${d.id}.wav` },
  );
}

function ev(id: string, type: EventType, day: DayId, extra: Partial<MockEvent>): MockEvent {
  return {
    id,
    type,
    day,
    qty: null,
    rate_paise: null,
    amount_paise: 0,
    note: null,
    target_id: null,
    old_amount_paise: null,
    new_amount_paise: null,
    confirmation_id: null,
    source: "seed",
    ...extra,
  };
}

function hex(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

function load(): Record<string, MockSession> {
  try {
    return JSON.parse(sessionStorage.getItem(STORE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

const sessions: Record<string, MockSession> = load();

function save() {
  try {
    sessionStorage.setItem(STORE_KEY, JSON.stringify(sessions));
  } catch {
    /* storage unavailable */
  }
}

function langOf(s: MockSession): Lang {
  return s.lang === "te" ? "te" : "hi";
}

function fresh(lang: Lang): MockSession {
  return {
    lang,
    events: SEED.map((e) => ({ ...e })),
    dialog: { state: "IDLE", prompt_hi: IDLE_PROMPT.hi, prompt_te: IDLE_PROMPT.te, prompt_en: IDLE_PROMPT.en, pending: null, retries: 0 },
    flags: { asked_balance_after_sat: false, compare_opened: false },
  };
}

function get(session: string): MockSession {
  if (!sessions[session]) sessions[session] = fresh("hi");
  return sessions[session];
}

const TE_UNITS = ["", "ఒకటి", "రెండు", "మూడు", "నాలుగు", "ఐదు", "ఆరు", "ఏడు", "ఎనిమిది", "తొమ్మిది"];
const TE_TEENS = ["పది", "పదకొండు", "పన్నెండు", "పదమూడు", "పద్నాలుగు", "పదిహేను", "పదహారు", "పదిహేడు", "పద్దెనిమిది", "పంతొమ్మిది"];
const TE_TENS = ["", "", "ఇరవై", "ముప్పై", "నలభై", "యాభై", "అరవై", "డెబ్బై", "ఎనభై", "తొంభై"];

function teBelow100(n: number): string {
  if (n < 10) return TE_UNITS[n];
  if (n < 20) return TE_TEENS[n - 10];
  const r = n % 10;
  return r ? `${TE_TENS[Math.floor(n / 10)]} ${TE_UNITS[r]}` : TE_TENS[Math.floor(n / 10)];
}

function teWords(n: number, attributive = false): string {
  if (n === 0) return "సున్నా";
  if (n >= 1000) return String(n);
  const h = Math.floor(n / 100);
  const r = n % 100;
  const parts: string[] = [];
  if (h === 1) parts.push(r ? "నూట" : "వంద");
  else if (h > 1) parts.push(`${TE_UNITS[h]} ${r || attributive ? "వందల" : "వందలు"}`);
  if (r) parts.push(teBelow100(r));
  return parts.join(" ");
}

function teRupees(paise: number): string {
  const n = Math.round(paise / 100);
  return n === 1 ? "ఒక రూపాయి" : `${teWords(n, true)} రూపాయలు`;
}

function teRupeesTo(paise: number): string {
  const n = Math.round(paise / 100);
  return n === 1 ? "ఒక రూపాయికి" : `${teWords(n, true)} రూపాయలకు`;
}

const TE_ENTRY: Record<Row["type"], string> = { delivery: "పీసుల కూలి", payment: "అందిన డబ్బు", deduction: "దారం కోసం కోత" };

function deriveRows(events: MockEvent[], contractorIds: Set<string> | null, lang: Lang): Row[] {
  const corrections = events.filter((e) => e.type === "correction");
  return events
    .filter((e) => e.type !== "correction")
    .map((e) => {
      const latest = corrections.filter((c) => c.target_id === e.id).at(-1);
      const row: Row = {
        id: e.id,
        type: e.type as Row["type"],
        day: e.day,
        day_hi: dayInfo(e.day).local,
        qty: e.qty,
        rate_paise: e.rate_paise,
        amount_paise: latest ? latest.new_amount_paise! : e.amount_paise,
        note: e.note,
        source: e.source,
        amended: latest ? { old_paise: e.amount_paise, new_paise: latest.new_amount_paise! } : null,
        only_mine: contractorIds ? !contractorIds.has(e.id) : false,
      };
      if (lang === "te") row.day_te = dayInfo(e.day, "te").local;
      return row;
    });
}

function balance(rows: Row[]): number {
  return rows.reduce((s, r) => s + (r.type === "delivery" ? 1 : -1) * r.amount_paise, 0);
}

function rs(paise: number) {
  return `₹${paise / 100}`;
}

function computeGap(mine: Row[], theirs: Row[], lang: Lang): Gap {
  const lines: Gap["lines"] = [];
  for (const row of mine) {
    const sign = row.type === "delivery" ? 1 : -1;
    const other = theirs.find((t) => t.id === row.id);
    const d = dayInfo(row.day);
    const dte = dayInfo(row.day, "te");
    if (!other) {
      lines.push({
        kind: "missing",
        row_id: row.id,
        label_hi: row.type === "delivery" ? `${d.local} का बंडल, ${row.qty} पीस (सिर्फ़ मेरे हिसाब में)` : `${d.local} की एंट्री (सिर्फ़ मेरे हिसाब में)`,
        label_en: row.type === "delivery" ? `${d.en} bundle, ${row.qty} pieces (only in my record)` : `${d.en} entry (only in my record)`,
        ...(lang === "te" ? { label_te: `${dte.local}, ${TE_ENTRY[row.type]}` } : {}),
        amount_paise: sign * row.amount_paise,
      });
    } else if (other.amount_paise !== row.amount_paise) {
      lines.push({
        kind: "amended",
        row_id: row.id,
        label_hi: `${d.local} की कटौती ${rs(other.amount_paise)} नहीं, ${rs(row.amount_paise)}`,
        label_en: `${d.en} deduction ${rs(other.amount_paise)} → ${rs(row.amount_paise)}`,
        ...(lang === "te" ? { label_te: `${dte.local}, ${TE_ENTRY[row.type]}, ${rs(other.amount_paise)} నుంచి ${rs(row.amount_paise)}కి` } : {}),
        amount_paise: sign * (row.amount_paise - other.amount_paise),
      });
    }
  }
  return { total_paise: lines.reduce((s, l) => s + l.amount_paise, 0), lines };
}

function steps(s: MockSession) {
  const satDone = s.events.some((e) => e.type === "delivery" && e.day === "sat" && e.source !== "seed");
  const ask = s.flags.asked_balance_after_sat;
  const done: Record<MissionStepId, boolean> = {
    record_saturday: satDone,
    ask_balance: ask,
    find_difference: s.flags.compare_opened && ask,
    fix_mistake: s.events.some((e) => e.type === "correction"),
  };
  return done;
}

function buildState(session: string): State {
  const s = get(session);
  const lang = langOf(s);
  const contractorRows = deriveRows(SEED, null, lang);
  const ids = new Set(contractorRows.map((r) => r.id));
  const rows = deriveRows(s.events, ids, lang);
  const done = steps(s);
  const firstOpen = STEPS.findIndex((id) => !done[id]);
  const dialog = structuredClone(s.dialog);
  if (lang !== "te") delete dialog.prompt_te;
  return {
    session,
    lang,
    balance_paise: balance(rows),
    rows,
    contractor: { rows: contractorRows, balance_paise: balance(contractorRows) },
    gap: computeGap(rows, contractorRows, lang),
    dialog: { ...dialog, pending: s.dialog.state === "CONFIRM" ? structuredClone(s.dialog.pending) : null },
    mission: {
      current: (firstOpen === -1 ? 5 : firstOpen + 1) as State["mission"]["current"],
      steps: STEPS.map((id) => ({ id, done: done[id] })),
    },
  };
}

const NUMBER_WORDS: Record<string, number> = {
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "दस": 10, "बारह": 12, "बीस": 20,
  "पच्चीस": 25, "तीस": 30, "चालीस": 40, "पचास": 50, "सौ": 100,
  "ఒకటి": 1, "రెండు": 2, "మూడు": 3, "నాలుగు": 4, "ఐదు": 5, "ఆరు": 6, "ఏడు": 7, "ఎనిమిది": 8, "తొమ్మిది": 9, "పది": 10,
  "పన్నెండు": 12, "ఇరవై": 20, "ముప్పై": 30, "నలభై": 40, "యాభై": 50, "అరవై": 60, "వంద": 100,
};

function numbers(text: string): number[] {
  const out: number[] = [];
  for (const w of text.split(/[\s,।.?]+/)) {
    const v = NUMBER_WORDS[w] ?? (/^\d+$/.test(w) ? Number(w) : NaN);
    if (Number.isNaN(v)) continue;
    const last = out[out.length - 1];
    if (last !== undefined && last >= 20 && last < 100 && last % 10 === 0 && v > 0 && v < 10) out[out.length - 1] = last + v;
    else out.push(v);
  }
  return out;
}

const LEX: Record<Lang, { yes: RegExp; no: RegExp; correction: RegExp; query: RegExp; delivery: RegExp }> = {
  hi: { yes: /हाँ|हां/, no: /नहीं/, correction: /गलत|गलती|बदल|ठीक/, query: /कितना|बाकी/, delivery: /पीस/ },
  te: { yes: /అవును/, no: /కాదు|వద్దు/, correction: /తప్పు|మార్చ/, query: /ఎంత|బాకీ/, delivery: /పీసు/ },
};

const SCRIPT: Record<Lang, { rate: string; amount: string; qty: string; day: string; yes: string; sat: string; balance: string; fix: string }> = {
  hi: { rate: "बारह रुपये", amount: "बीस रुपये", qty: "पच्चीस पीस", day: "गुरुवार", yes: "हाँ", sat: "आज पच्चीस पीस दिए", balance: "कितना बाकी है", fix: "गुरुवार की कटौती गलत है" },
  te: { rate: "పన్నెండు రూపాయలు", amount: "ఇరవై రూపాయలు", qty: "ఇరవై ఐదు పీసులు", day: "గురువారం", yes: "అవును", sat: "ఈరోజు ఇరవై ఐదు పీసులు ఇచ్చాను", balance: "ఎంత బాకీ ఉంది", fix: "గురువారం కోత తప్పు" },
};

function scriptedUtterance(s: MockSession): string {
  const done = steps(s);
  const sc = SCRIPT[langOf(s)];
  switch (s.dialog.state) {
    case "ASK_RATE":
      return sc.rate;
    case "ASK_NEW_AMOUNT":
      return sc.amount;
    case "ASK_QTY":
      return sc.qty;
    case "ASK_DAY":
      return sc.day;
    case "CONFIRM":
      return sc.yes;
    default:
      if (!done.record_saturday) return sc.sat;
      if (!done.ask_balance || !done.find_difference) return sc.balance;
      if (!done.fix_mistake) return sc.fix;
      return sc.balance;
  }
}

const HINT: L3 = { hi: " नीचे बटन भी दबा सकती हैं", te: " కింద ఉన్న బటన్లు కూడా వాడొచ్చు.", en: " You can also press the buttons below." };

function proposalReadback(p: Proposal): L3 {
  const d = dayInfo(p.day);
  const dte = dayInfo(p.day, "te").local;
  if (p.type === "delivery")
    return {
      hi: `${d.local}, ${p.qty} पीस, ${rs(p.rate_paise!)} हर पीस। कुल ${rs(p.amount_paise)}। जोड़ दूँ?`,
      te: `${dte} ఇచ్చిన పీసులు ${teWords(p.qty!)}. పీసుకు ${teRupees(p.rate_paise!)}. మొత్తం ${teRupees(p.amount_paise)}. లెక్కలో చేర్చనా?`,
      en: `${d.en}, ${p.qty} pieces at ${rs(p.rate_paise!)} each. Total ${rs(p.amount_paise)}. Shall I add it?`,
    };
  if (p.type === "correction")
    return {
      hi: `${d.local}, धागे की कटौती, ${rs(p.old_amount_paise!)} से ${rs(p.new_amount_paise!)}। बदल दूँ?`,
      te: `${dte} లెక్కలో దారం కోసం కోత ${teRupees(p.old_amount_paise!)} అని ఉంది. ${teRupeesTo(p.new_amount_paise!)} మార్చనా?`,
      en: `${d.en}, thread deduction, from ${rs(p.old_amount_paise!)} to ${rs(p.new_amount_paise!)}. Shall I change it?`,
    };
  if (p.type === "payment")
    return {
      hi: `${d.local}, ${rs(p.amount_paise)} मिले। जोड़ दूँ?`,
      te: `${dte} అందిన డబ్బు ${teRupees(p.amount_paise)}. లెక్కలో చేర్చనా?`,
      en: `${d.en}, received ${rs(p.amount_paise)}. Shall I add it?`,
    };
  return {
    hi: `${d.local}, कटौती, ${rs(p.amount_paise)}। जोड़ दूँ?`,
    te: `${dte}, దారం కోసం కోత, ${teRupees(p.amount_paise)}. లెక్కలో చేర్చనా?`,
    en: `${d.en}, deduction ${rs(p.amount_paise)}. Shall I add it?`,
  };
}

function setDialog(s: MockSession, state: Dialog["state"], text: L3, pending: Proposal | null = null) {
  s.dialog = { state, prompt_hi: text.hi, prompt_te: text.te, prompt_en: text.en, pending, retries: 0 };
}

interface StepResult {
  intent: string;
  slots: Record<string, unknown>;
  reply: L3;
  committed: string | null;
  already: boolean;
}

function commit(s: MockSession, p: Proposal, source: MockEvent["source"]): string {
  const existing = s.events.find((e) => e.confirmation_id === p.proposal_id);
  if (existing) return existing.id;
  const id = hex();
  s.events.push(
    ev(id, p.type, p.day, {
      qty: p.qty ?? null,
      rate_paise: p.rate_paise ?? null,
      amount_paise: p.amount_paise,
      note: p.note ?? null,
      target_id: p.target_id ?? null,
      old_amount_paise: p.old_amount_paise ?? null,
      new_amount_paise: p.new_amount_paise ?? null,
      confirmation_id: p.proposal_id,
      source,
    }),
  );
  return id;
}

function answer(s: MockSession, session: string, yes: boolean, source: MockEvent["source"]): StepResult {
  const p = s.dialog.pending!;
  if (!yes) {
    setDialog(s, "IDLE", IDLE_PROMPT);
    return { intent: "NO", slots: {}, reply: { hi: "ठीक है, नहीं जोड़ा।", te: "సరే, లెక్కలో చేర్చలేదు.", en: "Okay, not added." }, committed: null, already: false };
  }
  const id = commit(s, p, source);
  setDialog(s, "IDLE", IDLE_PROMPT);
  const bal = buildState(session).balance_paise;
  const changed = p.type === "correction";
  return {
    intent: "YES",
    slots: {},
    reply: {
      hi: `${changed ? "बदल दिया" : "जोड़ दिया"}। अब बाकी: ${rs(bal)}।`,
      te: `${changed ? "లెక్క మార్చాను" : "లెక్కలో చేర్చాను"}. ఇప్పుడు బాకీ ${teRupees(bal)}.`,
      en: `${changed ? "Changed" : "Added"}. Balance now ${rs(bal)}.`,
    },
    committed: id,
    already: false,
  };
}

function step(s: MockSession, session: string, text: string, source: MockEvent["source"]): StepResult {
  const lang = langOf(s);
  const lex = LEX[lang];
  const nums = numbers(text);
  const state = s.dialog.state;
  const reask = (): StepResult => {
    s.dialog.retries += 1;
    const extra = s.dialog.retries >= 2 ? HINT : { hi: "", te: "", en: "" };
    return {
      intent: "NONE",
      slots: {},
      reply: { hi: s.dialog.prompt_hi + extra.hi, te: (s.dialog.prompt_te ?? "") + (extra.te ? ` ${extra.te}` : ""), en: s.dialog.prompt_en + extra.en },
      committed: null,
      already: false,
    };
  };

  if (state === "CONFIRM") {
    if (lex.yes.test(text)) return answer(s, session, true, source);
    if (lex.no.test(text)) return answer(s, session, false, source);
    return reask();
  }
  if (state === "ASK_RATE" || state === "ASK_NEW_AMOUNT") {
    if (!nums.length) return reask();
    const pending = s.dialog.pending!;
    if (state === "ASK_RATE") {
      const rate = nums[0] * 100;
      const p: Proposal = { ...pending, proposal_id: hex(), rate_paise: rate, amount_paise: rate * (pending.qty ?? 0) };
      const rb = proposalReadback(p);
      setDialog(s, "CONFIRM", rb, p);
      return { intent: "NUMBER", slots: { rate_paise: rate }, reply: rb, committed: null, already: false };
    }
    const amount = nums[0] * 100;
    const p: Proposal = { ...pending, proposal_id: hex(), new_amount_paise: amount, amount_paise: amount };
    const rb = proposalReadback(p);
    setDialog(s, "CONFIRM", rb, p);
    return { intent: "NUMBER", slots: { new_amount_paise: amount }, reply: rb, committed: null, already: false };
  }
  if (state !== "IDLE") return reask();

  const isCorrection = lex.correction.test(text);
  if (lex.query.test(text) && !isCorrection) {
    const st = buildState(session);
    const sum = (t: Row["type"]) => st.rows.filter((r) => r.type === t).reduce((a, r) => a + r.amount_paise, 0);
    if (st.rows.some((r) => r.type === "delivery" && r.day === "sat" && r.source !== "seed")) s.flags.asked_balance_after_sat = true;
    return {
      intent: "QUERY",
      slots: {},
      reply: {
        hi: `काम ${rs(sum("delivery"))}, मिले ${rs(sum("payment"))}, कटौती ${rs(sum("deduction"))}। बाकी ${rs(st.balance_paise)}।`,
        te: `పీసుల కూలి ${teRupees(sum("delivery"))}. అందిన డబ్బు ${teRupees(sum("payment"))}. కోత ${teRupees(sum("deduction"))}. బాకీ ${teRupees(st.balance_paise)}.`,
        en: `Work ${rs(sum("delivery"))}, received ${rs(sum("payment"))}, deductions ${rs(sum("deduction"))}. Balance ${rs(st.balance_paise)}.`,
      },
      committed: null,
      already: false,
    };
  }
  if (isCorrection) {
    const day = (["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as DayId[]).find((d) => text.includes(dayInfo(d, lang).local)) ?? "thu";
    const rows = deriveRows(s.events, null, lang).filter((r) => r.day === day);
    const target = rows.find((r) => r.type === "deduction") ?? rows.at(-1);
    if (!target)
      return {
        intent: "CORRECTION",
        slots: { day },
        reply: { hi: "उस दिन कोई हिसाब नहीं है", te: "ఆ రోజు లెక్క ఏదీ లేదు.", en: "There is no entry that day" },
        committed: null,
        already: false,
      };
    const p: Proposal = {
      proposal_id: hex(),
      type: "correction",
      day,
      amount_paise: target.amount_paise,
      note: target.note,
      target_id: target.id,
      old_amount_paise: target.amount_paise,
      new_amount_paise: null,
    };
    const ask: L3 = { hi: "सही रकम कितनी है?", te: "సరైన మొత్తం ఎంత?", en: "What is the correct amount?" };
    setDialog(s, "ASK_NEW_AMOUNT", ask, p);
    return { intent: "CORRECTION", slots: { day, target_id: target.id }, reply: ask, committed: null, already: false };
  }
  if (lex.delivery.test(text)) {
    const qty = nums[0] ?? null;
    const p: Proposal = { proposal_id: hex(), type: "delivery", day: "sat", qty, rate_paise: null, amount_paise: 0 };
    const ask: L3 = { hi: "एक पीस का कितना?", te: "పీసుకు ఎంత?", en: "How much per piece?" };
    setDialog(s, "ASK_RATE", ask, p);
    return { intent: "DELIVERY", slots: { day: "sat", qty }, reply: ask, committed: null, already: false };
  }
  const example = scriptedUtterance(s);
  return {
    intent: "UNKNOWN",
    slots: {},
    reply: {
      hi: `समझ नहीं आया। ऐसे बोलिए: "${example}"`,
      te: `అర్థం కాలేదు. ${example}`,
      en: `I didn't understand. Try saying: "${example}"`,
    },
    committed: null,
    already: false,
  };
}

function delay<T>(value: T, ms = 450): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(structuredClone(value)), ms));
}

function toTurn(session: string, transcript: string, grammar: string, source: Turn["heard"]["source"], r: StepResult): Turn {
  save();
  const state = buildState(session);
  return {
    heard: { transcript, grammar_state: grammar, source },
    parse: { intent: r.intent, slots: r.slots },
    reply: { text_hi: r.reply.hi, text_en: r.reply.en, ...(state.lang === "te" ? { text_te: r.reply.te } : {}), audio_url: null },
    committed_event_id: r.committed,
    already_committed: r.already,
    state,
  };
}

function plain(s: MockSession): L3 {
  return { hi: s.dialog.prompt_hi, te: s.dialog.prompt_te ?? "", en: s.dialog.prompt_en };
}

export const mockApi: Api = {
  health: (lang = "hi") => delay<Health>({ ok: true, lang, stt: "ready", tts: "ready", cloud_voice: "key_not_set" }, 150),
  samples: (session = "demo") => delay(samplesFor(langOf(get(session))), 150),
  state: (session) => delay(buildState(session), 150),
  turn: (session, input: TurnInput) => {
    const s = get(session);
    const lang = langOf(s);
    const grammar = s.dialog.state;
    let transcript: string;
    let source: Turn["heard"]["source"];
    if ("audio" in input) {
      transcript = scriptedUtterance(s);
      source = "audio";
    } else if ("sample_id" in input) {
      const def = SAMPLE_DEFS.find((d) => d.id === input.sample_id);
      transcript = def ? def[lang] : "";
      source = "sample";
    } else {
      transcript = input.text;
      source = "text";
    }
    const r = step(s, session, transcript, source === "text" ? "text" : "voice");
    return delay(toTurn(session, transcript, grammar, source, r), 700);
  },
  confirm: (session, proposal_id, ans) => {
    const s = get(session);
    const prior = s.events.find((e) => e.confirmation_id === proposal_id);
    if (prior) {
      return delay(
        toTurn(session, "", "CONFIRM", "text", {
          intent: "YES",
          slots: {},
          reply: { hi: "यह पहले ही जुड़ चुका है।", te: "ఈ లెక్క ఇదివరకే చేర్చాను.", en: "This was already added." },
          committed: prior.id,
          already: true,
        }),
      );
    }
    if (s.dialog.state !== "CONFIRM" || s.dialog.pending?.proposal_id !== proposal_id) {
      return delay(toTurn(session, "", s.dialog.state, "text", { intent: "NONE", slots: {}, reply: plain(s), committed: null, already: false }));
    }
    const lang = langOf(s);
    const yesNo = ans === "yes" ? SCRIPT[lang].yes : lang === "te" ? "కాదు" : "नहीं";
    return delay(toTurn(session, yesNo, "CONFIRM", "text", answer(s, session, ans === "yes", "button")));
  },
  reset: (session, lang = "hi") => {
    sessions[session] = fresh(lang);
    save();
    return delay(buildState(session));
  },
  compareOpened: (session) => {
    get(session).flags.compare_opened = true;
    save();
    return delay(buildState(session), 200);
  },
  parchi: (session) => {
    const st = buildState(session);
    const parchi: Parchi = {
      session,
      lang: st.lang,
      generated_at: new Date().toISOString(),
      rows: st.rows,
      amendments: st.rows
        .filter((r) => r.amended)
        .map((r) => ({
          row_id: r.id,
          day_hi: r.day_hi,
          ...(st.lang === "te" ? { day_te: r.day_te } : {}),
          old_paise: r.amended!.old_paise,
          new_paise: r.amended!.new_paise,
        })),
      my_balance_paise: st.balance_paise,
      contractor_balance_paise: st.contractor.balance_paise,
      gap: st.gap,
    };
    return delay(parchi, 200);
  },
};
