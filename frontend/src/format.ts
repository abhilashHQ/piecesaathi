import type { Amendment, DayId, Dialog, GapLine, Row, Sample, Turn } from "./api";
import { t, type Copy, type Lang } from "./i18n";

export const DAYS: { id: DayId; hi: string; te: string; en: string; short: string }[] = [
  { id: "mon", hi: "सोमवार", te: "సోమవారం", en: "Monday", short: "Mon" },
  { id: "tue", hi: "मंगलवार", te: "మంగళవారం", en: "Tuesday", short: "Tue" },
  { id: "wed", hi: "बुधवार", te: "బుధవారం", en: "Wednesday", short: "Wed" },
  { id: "thu", hi: "गुरुवार", te: "గురువారం", en: "Thursday", short: "Thu" },
  { id: "fri", hi: "शुक्रवार", te: "శుక్రవారం", en: "Friday", short: "Fri" },
  { id: "sat", hi: "शनिवार", te: "శనివారం", en: "Saturday", short: "Sat" },
  { id: "sun", hi: "रविवार", te: "ఆదివారం", en: "Sunday", short: "Sun" },
];

export function dayInfo(id: DayId, lang: Lang = "hi") {
  const d = DAYS.find((x) => x.id === id);
  if (!d) return { id, local: id, en: id, short: id };
  return { id, local: d[lang], en: d.en, short: d.short };
}

export function dayLocal(row: { day: DayId; day_hi: string; day_te?: string }, lang: Lang): string {
  if (lang === "te") return row.day_te ?? dayInfo(row.day, "te").local;
  return row.day_hi;
}

const inr = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export function rupees(paise: number): string {
  const sign = paise < 0 ? "−" : "";
  return `${sign}₹${inr.format(Math.abs(paise) / 100)}`;
}

export function signedRupees(paise: number): string {
  return `${paise >= 0 ? "+" : "−"}₹${inr.format(Math.abs(paise) / 100)}`;
}

export function rowSign(row: Pick<Row, "type">): 1 | -1 {
  return row.type === "delivery" ? 1 : -1;
}

export function rowTitle(row: Pick<Row, "type" | "qty" | "rate_paise" | "note">, lang: Lang = "hi"): Copy {
  if (row.type === "delivery" && row.qty != null) {
    const rate = row.rate_paise != null ? ` × ${rupees(row.rate_paise)}` : "";
    return t(lang, "row.pieces", { qty: row.qty, rate });
  }
  if (row.type === "deduction") {
    const isThread = row.note && /धाग|దార/.test(row.note);
    if (isThread) return t(lang, "row.thread");
    return row.note ? t(lang, "row.deductionNote", { note: row.note }) : t(lang, "row.deduction");
  }
  return t(lang, row.type === "payment" ? "row.payment" : "row.delivery");
}

export function effectiveAmount(row: Row): number {
  return row.amended ? row.amended.new_paise : row.amount_paise;
}

export function balanceArithmetic(rows: Row[]): string {
  if (!rows.length) return "₹0";
  const parts = rows.map((r, i) => {
    const amount = `₹${inr.format(effectiveAmount(r) / 100)}`;
    if (i === 0) return rowSign(r) < 0 ? `− ${amount}` : amount;
    return `${rowSign(r) > 0 ? "+" : "−"} ${amount}`;
  });
  const total = rows.reduce((sum, r) => sum + rowSign(r) * effectiveAmount(r), 0);
  return `${parts.join(" ")} = ${rupees(total)}`;
}

export function promptLocal(d: Dialog, lang: Lang): string {
  return lang === "te" ? (d.prompt_te ?? "") : d.prompt_hi;
}

export function replyLocal(r: Turn["reply"], lang: Lang): string {
  return lang === "te" ? (r.text_te ?? "") : r.text_hi;
}

export function gapLabelLocal(l: GapLine, lang: Lang): string {
  return lang === "te" ? (l.label_te ?? "") : l.label_hi;
}

export function sampleLocal(s: Sample, lang: Lang): string {
  return lang === "te" ? (s.label_te ?? "") : s.label_hi;
}

export function amendDayLocal(a: Amendment, lang: Lang): string {
  return lang === "te" ? (a.day_te ?? "") : a.day_hi;
}
