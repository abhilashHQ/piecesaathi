import { useEffect, useRef } from "react";
import type { Proposal, Row, State, Turn } from "../api";
import { dayInfo, promptLocal, replyLocal, rowSign, rowTitle, rupees } from "../format";
import { t, type Lang } from "../i18n";
import { useCountUp } from "../hooks";
import type { MicIssue, RecorderPhase } from "../useRecorder";
import { CheckIcon, LockIcon, MicIcon, RowIcon, Spinner, StopIcon } from "./Icons";

export type Busy = null | "sending" | "sample" | "confirm";

interface Props {
  state: State;
  newRowIds: Set<string>;
  phase: RecorderPhase;
  elapsed: number;
  level: number;
  issue: MicIssue | null;
  busy: Busy;
  reply: Turn["reply"] | null;
  locked: boolean;
  pointed: boolean;
  onSkipIntro: () => void;
  onMicStart: () => void;
  onMicStop: () => void;
  onConfirm: (answer: "yes" | "no") => void;
}

const HOLD_MS = 350;

function KhataRow({ row, isNew, lang }: { row: Row; isNew: boolean; lang: Lang }) {
  const d = dayInfo(row.day, lang);
  const title = rowTitle(row, lang);
  const sign = rowSign(row) > 0 ? "+" : "−";
  return (
    <li className={`khata-row t-${row.type} ${isNew ? "is-new" : ""} ${row.amended ? "is-amended" : ""}`}>
      <span className="k-day">
        <span className="hi">{d.local}</span>
        <span className="en">{d.short}</span>
      </span>
      <span className="k-icon">
        <RowIcon type={row.type} />
      </span>
      <span className="k-what">
        <span className="hi">{title.local}</span>
        <span className="en">{title.en}</span>
      </span>
      <span className="k-amt num">
        {row.amended && (
          <s className="k-old" aria-label={`was ${rupees(row.amended.old_paise)}`}>
            {rupees(row.amended.old_paise)}
          </s>
        )}
        <span className={`k-new ${rowSign(row) > 0 ? "pos" : "neg"}`}>
          {sign}
          {rupees(row.amount_paise)}
        </span>
      </span>
    </li>
  );
}

function PendingRow({ p, lang }: { p: Proposal; lang: Lang }) {
  const d = dayInfo(p.day, lang);
  if (p.type === "correction") {
    return (
      <li className="khata-row is-pending">
        <span className="k-day">
          <span className="hi">{d.local}</span>
          <span className="en">{d.short}</span>
        </span>
        <span className="k-icon">
          <RowIcon type="deduction" />
        </span>
        <span className="k-what">
          <span className="hi">{t(lang, "pending.change").local}</span>
          <span className="en">{t(lang, "pending.change").en}</span>
        </span>
        <span className="k-amt num">
          <s className="k-old">{rupees(p.old_amount_paise ?? 0)}</s>
          <span className="k-new">{rupees(p.new_amount_paise ?? p.amount_paise)}</span>
        </span>
      </li>
    );
  }
  const title = rowTitle({ type: p.type, qty: p.qty ?? null, rate_paise: p.rate_paise ?? null, note: p.note ?? null }, lang);
  return (
    <li className="khata-row is-pending">
      <span className="k-day">
        <span className="hi">{d.local}</span>
        <span className="en">{d.short}</span>
      </span>
      <span className="k-icon">
        <RowIcon type={p.type} />
      </span>
      <span className="k-what">
        <span className="hi">{title.local}</span>
        <span className="en">{t(lang, "pending.hint").en}</span>
      </span>
      <span className="k-amt num">
        <span className="k-new">
          {p.type === "delivery" ? "+" : "−"}
          {rupees(p.amount_paise)}
        </span>
      </span>
    </li>
  );
}

export function Phone({ state, newRowIds, phase, elapsed, level, issue, busy, reply, locked, pointed, onSkipIntro, onMicStart, onMicStop, onConfirm }: Props) {
  const { value, moving } = useCountUp(state.balance_paise);
  const listRef = useRef<HTMLOListElement>(null);
  const downAt = useRef(0);
  const { dialog } = state;
  const lang = state.lang;
  const pending = dialog.state === "CONFIRM" ? dialog.pending : null;
  const recording = phase === "recording";
  const micDisabled = busy !== null || issue === "insecure" || issue === "unsupported";

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, [state.rows.length, pending?.proposal_id]);

  const onPointerDown = (e: React.PointerEvent) => {
    if (micDisabled) return;
    e.preventDefault();
    if (phase !== "idle") {
      onMicStop();
      downAt.current = 0;
      return;
    }
    downAt.current = performance.now();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    onMicStart();
  };

  const onPointerUp = () => {
    if (!downAt.current) return;
    const held = performance.now() - downAt.current;
    downAt.current = 0;
    if (held > HOLD_MS) onMicStop();
  };

  const onClick = (e: React.MouseEvent) => {
    if (e.detail !== 0 || micDisabled) return;
    if (phase === "idle") onMicStart();
    else onMicStop();
  };

  const seconds = Math.floor(elapsed / 1000);
  const micKey = recording ? "mic.stop" : phase === "starting" ? "mic.opening" : "mic.hold";
  const micLabel = `${t(lang, micKey).local} · ${t(lang, micKey).en}`;

  return (
    <div className={`phone ${pointed ? "is-pointed" : ""}`} role="group" aria-label="Shabana's phone (fictional example)">
      <div className="phone-screen">
        <div className="phone-status" aria-hidden="true">
          <span className="num">9:41</span>
          <span className="phone-notch" />
          <span className="phone-battery" />
        </div>
        <div className="phone-body" inert={locked}>
        <header className="phone-head">
          <span className="phone-title">
            <span className="hi">{t(lang, "phone.title").local}</span>
            <span className="en">{t(lang, "phone.title").en}</span>
          </span>
          <span className={`balance ${moving ? "is-moving" : ""}`} aria-live="polite">
            <span className="balance-label">
              <span className="hi">{t(lang, "phone.due").local}</span>
              <span className="en">{t(lang, "phone.due").en}</span>
            </span>
            <span className="balance-value num">{rupees(Math.round(value / 100) * 100)}</span>
          </span>
        </header>

        <ol className="khata" ref={listRef} aria-label="Khata entries">
          {state.rows.map((row) => (
            <KhataRow key={row.id} row={row} isNew={newRowIds.has(row.id)} lang={lang} />
          ))}
          {pending && <PendingRow p={pending} lang={lang} />}
          {state.rows.length === 0 && !pending && (
            <li className="khata-empty">
              <span className="hi">{t(lang, "khata.empty").local}</span>
              <span className="en">{t(lang, "khata.empty").en}</span>
            </li>
          )}
        </ol>

        <div className="phone-prompt" aria-live="polite">
          <span className="hi">{(reply && replyLocal(reply, lang)) || promptLocal(dialog, lang) || t(lang, "phone.idle").local}</span>
          <span className="en">{reply?.text_en || dialog.prompt_en || t(lang, "phone.idle").en}</span>
        </div>

        {pending ? (
          <div className="confirm-row">
            <button type="button" className="btn btn-yes" disabled={busy !== null} onClick={() => onConfirm("yes")}>
              <CheckIcon size={22} />
              <span>
                <span className="hi">{t(lang, "btn.yes").local}</span>
                <span className="en">{t(lang, "btn.yes").en}</span>
              </span>
            </button>
            <button type="button" className="btn btn-no" disabled={busy !== null} onClick={() => onConfirm("no")}>
              <span>
                <span className="hi">{t(lang, "btn.no").local}</span>
                <span className="en">{t(lang, "btn.no").en}</span>
              </span>
            </button>
          </div>
        ) : null}

        <div className="mic-wrap">
          <button
            type="button"
            className={`mic ${recording ? "is-recording" : ""} ${pending ? "is-small" : ""}`}
            style={{ "--level": level.toFixed(3) } as React.CSSProperties}
            disabled={micDisabled}
            aria-pressed={recording}
            aria-label={micLabel}
            onPointerDown={onPointerDown}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            onClick={onClick}
            onContextMenu={(e) => e.preventDefault()}
          >
            <span className="mic-ring" aria-hidden="true" />
            {busy === "sending" || busy === "confirm" ? <Spinner size={30} /> : recording ? <StopIcon /> : <MicIcon size={pending ? 26 : 38} />}
          </button>
          <span className="mic-caption" aria-live="polite">
            {busy === "sending" ? (
              <>
                <span className="hi">{t(lang, "mic.sending").local}</span>
                <span className="en">{t(lang, "mic.sending").en}</span>
              </>
            ) : recording ? (
              <>
                <span className="hi num">{t(lang, "mic.recording", { s: String(seconds).padStart(2, "0") }).local}</span>
                <span className="en">{t(lang, "mic.recording").en}</span>
              </>
            ) : issue === "insecure" || issue === "unsupported" ? (
              <>
                <span className="hi">{t(lang, "mic.unavailable").local}</span>
                <span className="en">{t(lang, "mic.unavailable").en}</span>
              </>
            ) : (
              <>
                <span className="hi">{t(lang, "mic.caption").local}</span>
                <span className="en">{t(lang, "mic.caption").en}</span>
              </>
            )}
          </span>
        </div>
        </div>
        {locked && (
          <div className="phone-lock">
            <LockIcon />
            <span className="hi">{t(lang, "phone.lock").local}</span>
            <span className="en">{t(lang, "phone.lock").en}</span>
            <button type="button" className="link-btn" onClick={onSkipIntro}>
              Skip intro
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
