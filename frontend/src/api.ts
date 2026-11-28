import type { Lang } from "./i18n";

export type DayId = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
export type RowType = "delivery" | "payment" | "deduction";
export type EventType = RowType | "correction";
export type Source = "seed" | "voice" | "button" | "text";

export type DialogStateName =
  | "IDLE"
  | "ASK_QTY"
  | "ASK_RATE"
  | "ASK_AMOUNT"
  | "ASK_TYPE"
  | "ASK_DAY"
  | "ASK_NEW_AMOUNT"
  | "CONFIRM";

export type MissionStepId = "record_saturday" | "ask_balance" | "find_difference" | "fix_mistake";

export interface Row {
  id: string;
  type: RowType;
  day: DayId;
  day_hi: string;
  day_te?: string;
  qty: number | null;
  rate_paise: number | null;
  amount_paise: number;
  note: string | null;
  source: Source;
  amended: { old_paise: number; new_paise: number } | null;
  only_mine: boolean;
}

export interface GapLine {
  kind: "missing" | "amended";
  row_id: string;
  label_hi: string;
  label_en: string;
  label_te?: string;
  amount_paise: number;
}

export interface Gap {
  total_paise: number;
  lines: GapLine[];
}

export interface Proposal {
  proposal_id: string;
  type: EventType;
  day: DayId;
  qty?: number | null;
  rate_paise?: number | null;
  amount_paise: number;
  note?: string | null;
  target_id?: string | null;
  old_amount_paise?: number | null;
  new_amount_paise?: number | null;
}

export interface Dialog {
  state: DialogStateName;
  prompt_hi: string;
  prompt_en: string;
  prompt_te?: string;
  pending: Proposal | null;
  retries: number;
}

export interface Mission {
  current: 1 | 2 | 3 | 4 | 5;
  steps: { id: MissionStepId; done: boolean }[];
}

export interface State {
  session: string;
  lang: Lang;
  balance_paise: number;
  rows: Row[];
  contractor: { rows: Row[]; balance_paise: number };
  gap: Gap;
  dialog: Dialog;
  mission: Mission;
}

export interface Turn {
  heard: { transcript: string; grammar_state: string; source: "audio" | "sample" | "text" };
  parse: { intent: string; slots: Record<string, unknown> };
  reply: { text_hi: string; text_en: string; text_te?: string; audio_url: string | null };
  committed_event_id: string | null;
  already_committed: boolean;
  state: State;
}

export interface Health {
  ok: boolean;
  lang?: Lang;
  stt: "ready" | "unavailable";
  tts: "ready" | "unavailable";
  cloud_voice: "key_not_set" | "configured";
}

export interface Sample {
  id: string;
  label_hi: string;
  label_te?: string;
  label_en: string;
  for_state: DialogStateName;
  url: string;
}

export interface Amendment {
  row_id: string;
  day_hi: string;
  day_te?: string;
  old_paise: number;
  new_paise: number;
}

export interface Parchi {
  session: string;
  lang: Lang;
  generated_at: string;
  rows: Row[];
  amendments: Amendment[];
  my_balance_paise: number;
  contractor_balance_paise: number;
  gap: Gap;
}

export type TurnInput = { audio: Blob } | { sample_id: string } | { text: string };

export interface Api {
  health(lang?: Lang): Promise<Health>;
  samples(session?: string): Promise<Sample[]>;
  state(session: string): Promise<State>;
  turn(session: string, input: TurnInput): Promise<Turn>;
  confirm(session: string, proposal_id: string, answer: "yes" | "no"): Promise<Turn>;
  reset(session: string, lang?: Lang): Promise<State>;
  compareOpened(session: string): Promise<State>;
  parchi(session: string): Promise<Parchi>;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`/api${path}`, init);
  if (!response.ok) {
    let detail = response.statusText;
    try {
      const body = await response.json();
      if (typeof body?.detail === "string") detail = body.detail;
    } catch {
      /* non-JSON error body */
    }
    throw new ApiError(response.status, detail || `HTTP ${response.status}`);
  }
  return (await response.json()) as T;
}

function postJson<T>(path: string, body: unknown): Promise<T> {
  return request<T>(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

function extensionFor(type: string): string {
  if (type.includes("webm")) return "webm";
  if (type.includes("mp4")) return "m4a";
  if (type.includes("ogg")) return "ogg";
  if (type.includes("wav")) return "wav";
  return "bin";
}

function withLang<T extends { lang?: Lang }>(value: T): T & { lang: Lang } {
  return { ...value, lang: value.lang === "te" ? "te" : "hi" };
}

function normTurn(turn: Turn): Turn {
  return { ...turn, state: withLang(turn.state) };
}

const httpApi: Api = {
  health: (lang) => request<Health>(lang ? `/health?lang=${lang}` : "/health"),
  samples: (session) => request<Sample[]>(session ? `/samples?session=${encodeURIComponent(session)}` : "/samples"),
  state: (session) => request<State>(`/state?session=${encodeURIComponent(session)}`).then(withLang),
  turn: (session, input) => {
    const form = new FormData();
    form.append("session", session);
    if ("audio" in input) form.append("audio", input.audio, `turn.${extensionFor(input.audio.type)}`);
    else if ("sample_id" in input) form.append("sample_id", input.sample_id);
    else form.append("text", input.text);
    return request<Turn>("/turn", { method: "POST", body: form }).then(normTurn);
  },
  confirm: (session, proposal_id, answer) => postJson<Turn>("/confirm", { session, proposal_id, answer }).then(normTurn),
  reset: (session, lang) => postJson<State>("/reset", { session, lang }).then(withLang),
  compareOpened: (session) => postJson<State>("/mission/compare-opened", { session }).then(withLang),
  parchi: (session) => request<Parchi>(`/parchi?session=${encodeURIComponent(session)}`).then(withLang),
};

let active: Promise<Api> | null = null;

export function api(): Promise<Api> {
  if (!active) {
    active = __MOCK__ ? import("./mock").then((m) => m.mockApi) : Promise.resolve(httpApi);
  }
  return active;
}

export const isMock = __MOCK__;

function randomId(): string {
  const bytes = new Uint8Array(6);
  crypto.getRandomValues(bytes);
  return "tab-" + Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

export function resolveSession(): string {
  const params = new URLSearchParams(window.location.search);
  const explicit = params.get("session");
  if (explicit) return explicit;
  if (params.get("fresh") === "1") {
    const key = "piecesaathi.session";
    try {
      const existing = sessionStorage.getItem(key);
      if (existing) return existing;
      const id = randomId();
      sessionStorage.setItem(key, id);
      return id;
    } catch {
      return randomId();
    }
  }
  return "demo";
}
