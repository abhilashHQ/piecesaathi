import type { Row, Turn } from "../api";
import { balanceArithmetic, replyLocal, rupees } from "../format";
import { t, type CopyKey, type Lang } from "../i18n";
import type { MicIssue } from "../useRecorder";
import { PlayIcon } from "./Icons";

interface Props {
  turn: Turn | null;
  rows: Row[];
  error: string | null;
  issue: MicIssue | null;
  lang: Lang;
  onReplay: () => void;
}

function slotValue(key: string, v: unknown): string {
  if (typeof v === "number" && key.endsWith("_paise")) return `${v} (${rupees(v)})`;
  return typeof v === "string" ? v : JSON.stringify(v);
}

function Heard({ turn, rows, lang }: { turn: Turn; rows: Row[]; lang: Lang }) {
  const slots = Object.entries(turn.parse.slots ?? {});
  const pending = turn.state.dialog.pending;
  return (
    <details className="heard">
      <summary>
        <span className="hi">{t(lang, "talk.heard").local}</span>
        <span className="en">{t(lang, "talk.heard").en}</span>
      </summary>
      <dl>
        <dt>Transcript</dt>
        <dd className="mono">{turn.heard.transcript ? `“${turn.heard.transcript}”` : "(nothing recognised)"}</dd>
        <dt>Grammar</dt>
        <dd className="mono">{turn.heard.grammar_state}</dd>
        <dt>Source</dt>
        <dd className="mono">{turn.heard.source}</dd>
        <dt>Intent</dt>
        <dd className="mono">{turn.parse.intent}</dd>
        {slots.length > 0 && (
          <>
            <dt>Slots</dt>
            <dd className="mono">
              {slots.map(([k, v]) => (
                <span key={k} className="slot">
                  {k} = {slotValue(k, v)}
                </span>
              ))}
            </dd>
          </>
        )}
        {pending?.type === "delivery" && pending.qty != null && pending.rate_paise != null && (
          <>
            <dt>Proposal</dt>
            <dd className="mono">
              {pending.qty} × {rupees(pending.rate_paise)} = {rupees(pending.amount_paise)}
            </dd>
          </>
        )}
        {turn.committed_event_id && (
          <>
            <dt>Balance</dt>
            <dd className="mono">{balanceArithmetic(rows)}</dd>
            <dt>Event</dt>
            <dd className="mono">
              {turn.committed_event_id.slice(0, 12)}
              {turn.already_committed ? " (already committed, not duplicated)" : ""}
            </dd>
          </>
        )}
      </dl>
    </details>
  );
}

export function Conversation({ turn, rows, error, issue, lang, onReplay }: Props) {
  return (
    <section className="talk" aria-label="Latest exchange" aria-live="polite">
      {turn && (
        <>
          <div className="exchange">
            {turn.heard.transcript && (
              <p className="exchange-me">
                <span className="exchange-who">{`${t(lang, "talk.you").local} · ${t(lang, "talk.you").en}`}</span>
                <span className="hi">“{turn.heard.transcript}”</span>
              </p>
            )}
            <p className="exchange-app">
              <span className="exchange-who">
                {`${t(lang, "talk.app").local} · ${t(lang, "talk.app").en}`}
                {turn.reply.audio_url && (
                  <button type="button" className="replay" onClick={onReplay} aria-label="Play reply again">
                    <PlayIcon size={12} /> {`${t(lang, "talk.play").local} · ${t(lang, "talk.play").en}`}
                  </button>
                )}
              </span>
              <span className="hi">{replyLocal(turn.reply, lang)}</span>
              <span className="en">{turn.reply.text_en}</span>
            </p>
          </div>
          <Heard turn={turn} rows={rows} lang={lang} />
        </>
      )}
      {error && (
        <p className="alert" role="alert">
          <span className="hi">{t(lang, "talk.oops").local}</span>
          <span className="en">{error}</span>
        </p>
      )}
      {issue && (
        <p className="alert alert-mic" role="status">
          <span className="hi">{t(lang, `issue.${issue}` as CopyKey).local}</span>
          <span className="en">{t(lang, `issue.${issue}` as CopyKey).en}</span>
        </p>
      )}
    </section>
  );
}
