import { useEffect, useRef, useState } from "react";
import type { DialogStateName, MissionStepId, Sample, State, Turn } from "../api";
import { gapLabelLocal, rupees, sampleLocal, signedRupees } from "../format";
import { t, type CopyKey, type Lang } from "../i18n";
import { prefersReducedMotion } from "../hooks";
import type { MicIssue } from "../useRecorder";
import { ComparePanel } from "./ComparePanel";
import { Conversation } from "./Conversation";
import { CheckIcon, PlayIcon, Spinner } from "./Icons";

const STEP_DONE_EN: Record<MissionStepId, string> = {
  record_saturday: "Saturday's bundle is in her khata.",
  ask_balance: "She asked for the balance and heard the breakdown.",
  find_difference: "She compared her khata with the register.",
  fix_mistake: "Thursday's deduction is corrected from ₹30 to ₹20.",
};

const ANSWER_STATES = new Set<string>(["ASK_QTY", "ASK_RATE", "ASK_AMOUNT", "ASK_TYPE", "ASK_DAY", "ASK_NEW_AMOUNT", "CONFIRM"]);

const IDLE_CLIP: Partial<Record<MissionStepId, string>> = {
  record_saturday: "sat_qty",
  ask_balance: "ask_balance",
  fix_mistake: "fix",
};

const stepTitle = (id: MissionStepId) => `step.${id}.title` as CopyKey;

interface Props {
  state: State;
  turn: Turn | null;
  error: string | null;
  issue: MicIssue | null;
  samples: Sample[] | null;
  busy: boolean;
  playingSample: string | null;
  compareOpen: boolean;
  opening: boolean;
  onSample: (s: Sample) => void;
  onReplay: () => void;
  onOpenCompare: () => void;
  onOpenParchi: () => void;
}

function Samples({
  samples,
  dialogState,
  stepId,
  issue,
  busy,
  playingSample,
  onSample,
  lang,
}: Pick<Props, "samples" | "issue" | "busy" | "playingSample" | "onSample"> & { dialogState: DialogStateName; stepId: MissionStepId; lang: Lang }) {
  const suggest = dialogState === "IDLE" ? IDLE_CLIP[stepId] : undefined;
  const visible = (samples ?? [])
    .filter((s) => s.for_state === dialogState)
    .map((s) => ({ s, hot: dialogState !== "IDLE" || s.id === suggest }))
    .sort((a, b) => Number(b.hot) - Number(a.hot));

  const hot = visible.filter((v) => v.hot);
  const rest = visible.filter((v) => !v.hot);
  const clip = ({ s, hot: isHot }: { s: Sample; hot: boolean }) => (
    <button key={s.id} type="button" className={`sample ${isHot ? "is-hot" : ""}`} disabled={busy} onClick={() => onSample(s)}>
      <span className="sample-play" aria-hidden="true">
        {playingSample === s.id ? <Spinner size={16} /> : <PlayIcon size={14} />}
      </span>
      <span>
        <span className="hi">{sampleLocal(s, lang)}</span>
        <span className="en">{s.label_en}</span>
      </span>
    </button>
  );

  return (
    <div className={`samples ${issue ? "is-primary" : ""}`}>
      <h3 id="samples-title">
        <span className="hi">{t(lang, "samples.title").local}</span>
        <span className="en">{t(lang, "samples.title").en}</span>
      </h3>
      {samples === null ? (
        <p className="muted">Loading examples…</p>
      ) : visible.length === 0 ? (
        <p className="muted">
          <span className="hi">{t(lang, "samples.none").local}</span>
          <span className="en">{t(lang, "samples.none").en}</span>
        </p>
      ) : (
        <>
          {hot.length > 0 && (
            <div className="sample-list" role="group" aria-labelledby="samples-title">
              {hot.map(clip)}
            </div>
          )}
          {rest.length > 0 && (
            <details className="other-samples">
              <summary>Other examples ({rest.length})</summary>
              <div className="sample-list">{rest.map(clip)}</div>
            </details>
          )}
        </>
      )}
    </div>
  );
}

function Payoff({ state, onOpenParchi, anchor }: { state: State; onOpenParchi: () => void; anchor: React.RefObject<HTMLElement | null> }) {
  const { gap, contractor } = state;
  const lang = state.lang;
  const title = t(lang, "payoff.title", { mine: rupees(state.balance_paise), theirs: rupees(contractor.balance_paise), gap: rupees(gap.total_paise) });
  return (
    <section className="payoff" aria-labelledby="payoff-title" ref={anchor}>
      <p className="payoff-kicker">
        <span className="hi">{t(lang, "payoff.kicker").local}</span>
        <span className="en">{t(lang, "payoff.kicker").en}</span>
      </p>
      <h2 id="payoff-title" className="payoff-title">
        <span className="hi">{title.local}</span>
        <span className="en num">{title.en}</span>
      </h2>
      <ul className="payoff-lines">
        {gap.lines.map((l) => (
          <li key={l.row_id}>
            <span className="num payoff-amt">{signedRupees(l.amount_paise)}</span>
            <span>
              <span className="hi">{gapLabelLocal(l, lang)}</span>
              <span className="en">{l.label_en}</span>
            </span>
          </li>
        ))}
      </ul>
      <button type="button" className="btn btn-accent btn-big" onClick={onOpenParchi}>
        <span className="hi">{t(lang, "payoff.open").local}</span>
        <span className="en">{t(lang, "payoff.open").en}</span>
      </button>
    </section>
  );
}

export function Demo({ state, turn, error, issue, samples, busy, playingSample, compareOpen, opening, onSample, onReplay, onOpenCompare, onOpenParchi }: Props) {
  const { mission, dialog } = state;
  const lang = state.lang;
  const allDone = mission.current === 5;
  const [viewed, setViewed] = useState<number | null>(null);

  const compareRef = useRef<HTMLDivElement>(null);
  const payoffRef = useRef<HTMLElement>(null);
  const findDone = mission.steps[2].done;
  const seen = useRef({ compareOpen, findDone, allDone });

  useEffect(() => setViewed(null), [mission.current]);

  useEffect(() => {
    const before = seen.current;
    seen.current = { compareOpen, findDone, allDone };
    const behavior: ScrollBehavior = prefersReducedMotion() ? "auto" : "smooth";
    const frame = requestAnimationFrame(() => {
      if (allDone && !before.allDone) payoffRef.current?.scrollIntoView({ behavior, block: "nearest" });
      else if ((compareOpen && !before.compareOpen) || (findDone && !before.findDone)) compareRef.current?.scrollIntoView({ behavior, block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [compareOpen, findDone, allDone]);

  const shownIndex = viewed ?? (allDone ? null : mission.current - 1);
  const shown = shownIndex === null ? null : mission.steps[shownIndex];
  const copyTitle = shown ? t(lang, stepTitle(shown.id)) : null;
  const isCurrent = shownIndex !== null && mission.current === shownIndex + 1;
  const answer = ANSWER_STATES.has(dialog.state) ? t(lang, `answer.${dialog.state}` as CopyKey) : null;
  const sayCopy = shown && shown.id !== "find_difference" ? t(lang, `step.${shown.id}.say` as CopyKey) : null;
  const doCopy = shown?.id === "find_difference" ? t(lang, "step.find_difference.do") : null;
  const showCompare = shownIndex === 2 || (compareOpen && (shownIndex === 3 || shownIndex === null));

  return (
    <div className="demo">
      <nav aria-label="Demo steps">
        <ol className="steps">
          {mission.steps.map((step, i) => {
            const current = mission.current === i + 1;
            const status = step.done ? "done" : current ? "current" : "todo";
            return (
              <li key={step.id}>
                <button
                  type="button"
                  className={`step is-${status} ${shownIndex === i ? "is-viewed" : ""}`}
                  aria-current={current ? "step" : undefined}
                  aria-controls="step-panel"
                  onClick={() => setViewed(i)}
                >
                  <span className="step-badge">{step.done ? <CheckIcon size={18} /> : i + 1}</span>
                  <span className="step-label">
                    <span className="hi">{t(lang, stepTitle(step.id)).local}</span>
                    <span className="en">{t(lang, stepTitle(step.id)).en}</span>
                    <span className="sr-only">{step.done ? "Done" : current ? "Current step" : "Not done yet"}</span>
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {allDone && <Payoff state={state} onOpenParchi={onOpenParchi} anchor={payoffRef} />}

      {shown && copyTitle && (
        <section id="step-panel" className="step-card" key={shown.id} aria-label={`Step ${shownIndex! + 1}: ${copyTitle.en}`}>
          <p className="step-kicker">
            Step {shownIndex! + 1} of 4 · {shown.done ? "done" : isCurrent ? "your turn" : "coming up"}
          </p>
          <h2 className="step-title">
            <span className="hi">{copyTitle.local}</span>
            <span className="en">{copyTitle.en}</span>
          </h2>

          {shown.done ? (
            <>
              <p className="step-done">
                <CheckIcon size={20} />
                <span className="en">{STEP_DONE_EN[shown.id]}</span>
              </p>
              <Conversation turn={turn} rows={state.rows} error={error} issue={issue} lang={lang} onReplay={onReplay} />
            </>
          ) : (
            <>
              {sayCopy ? (
                <div className="say">
                  <span className="say-tag">{`${t(lang, isCurrent && answer ? "say.now" : "say.say").local} · ${t(lang, isCurrent && answer ? "say.now" : "say.say").en}`}</span>
                  <span className="say-hi">“{isCurrent && answer ? answer.local : sayCopy.local}”</span>
                  <span className="en">{isCurrent && answer ? answer.en : sayCopy.en}</span>
                </div>
              ) : (
                <div className="say">
                  <span className="say-tag">{`${t(lang, "say.do").local} · ${t(lang, "say.do").en}`}</span>
                  <span className="say-hi">{doCopy?.local}</span>
                  <span className="en">{doCopy?.en}</span>
                </div>
              )}
              <Conversation turn={turn} rows={state.rows} error={error} issue={issue} lang={lang} onReplay={onReplay} />
              {isCurrent ? (
                (shown.id !== "find_difference" || dialog.state !== "IDLE") && (
                  <Samples
                    samples={samples}
                    dialogState={dialog.state}
                    stepId={shown.id}
                    issue={issue}
                    busy={busy}
                    playingSample={playingSample}
                    onSample={onSample}
                    lang={lang}
                  />
                )
              ) : (
                <p className="step-later">
                  <span className="en">The backend marks each step done, so finish the earlier ones first.</span>
                  <button type="button" className="link-btn" onClick={() => setViewed(null)}>
                    Back to the current step
                  </button>
                </p>
              )}
            </>
          )}
        </section>
      )}

      {showCompare && (
        <div ref={compareRef} className="compare-anchor">
          <ComparePanel state={state} open={compareOpen} opening={opening} onOpen={onOpenCompare} />
        </div>
      )}

      {!shown && <Conversation turn={turn} rows={state.rows} error={error} issue={issue} lang={lang} onReplay={onReplay} />}
    </div>
  );
}
