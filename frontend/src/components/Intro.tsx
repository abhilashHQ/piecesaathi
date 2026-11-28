import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import work from "../assets/story/01-work.svg";
import slips from "../assets/story/02-slips.svg";
import registers from "../assets/story/03-registers.svg";
import voice from "../assets/story/04-voice.svg";
import { t, type CopyKey, type Lang } from "../i18n";

const FLOW_KEYS: CopyKey[] = ["flow.1", "flow.2", "flow.3", "flow.4"];
const MINI_KEYS: CopyKey[] = ["mini.1", "mini.2", "mini.3", "mini.4"];
const BODY_KEYS = new Set<string>(["intro.3.body", "intro.4.body"]);

const LANGS: { id: Lang; label: string }[] = [
  { id: "hi", label: "हिन्दी · Hindi" },
  { id: "te", label: "తెలుగు · Telugu" },
];

interface Chapter {
  title: string;
  art: string | null;
  alt: string;
  head: CopyKey;
  body: string;
}

function PointArt() {
  return (
    <svg viewBox="0 0 400 250" role="img" aria-label="An arrow pointing at the phone" className="point-art">
      <rect x="250" y="14" width="120" height="222" rx="22" fill="var(--ink)" />
      <rect x="258" y="24" width="104" height="202" rx="15" fill="var(--paper)" />
      <rect x="258" y="24" width="104" height="38" rx="15" fill="var(--primary)" />
      <rect x="258" y="46" width="104" height="16" fill="var(--primary)" />
      <circle cx="310" cy="192" r="19" fill="var(--primary)" />
      <rect x="305" y="183" width="10" height="16" rx="5" fill="#fff" />
      <rect x="268" y="76" width="84" height="12" rx="4" fill="var(--surface)" />
      <rect x="268" y="96" width="84" height="12" rx="4" fill="var(--surface)" />
      <rect x="268" y="116" width="84" height="12" rx="4" fill="var(--accent)" opacity=".5" />
      <g className="point-arrow">
        <path d="M24 125h160" stroke="var(--accent)" strokeWidth="14" strokeLinecap="round" />
        <path d="M148 85l48 40-48 40" stroke="var(--accent)" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </g>
    </svg>
  );
}

const CHAPTERS: Chapter[] = [
  {
    title: "Who it's for",
    art: work,
    alt: "Shabana, a fictional example, doing zari embroidery at home",
    head: "intro.1.head",
    body: "She is a fictional example. A contractor gives her the work and pays her by the piece, once a week on settlement day.",
  },
  {
    title: "The problem",
    art: slips,
    alt: "Paper slips for Monday, Wednesday and Thursday",
    head: "intro.2.head",
    body: "Her side is paper slips and memory. When the two numbers disagree, she has nothing solid to point to.",
  },
  {
    title: "What PieceSaathi does",
    art: voice,
    alt: "Shabana speaking into her phone",
    head: "intro.3.head",
    body: "intro.3.body",
  },
  {
    title: "How to use this demo",
    art: null,
    alt: "",
    head: "intro.4.head",
    body: "intro.4.body",
  },
  {
    title: "Today's mission",
    art: registers,
    alt: "The contractor's register showing 150 rupees due",
    head: "intro.5.head",
    body: "Record the bundle, check the balance, compare with his register, and fix what is wrong.",
  },
];

function chapterExtra(index: number, lang: Lang): ReactNode {
  if (index === 2) {
    return (
      <ol className="flow" aria-label="How one entry works">
        {FLOW_KEYS.map((k) => (
          <li key={k}>
            <span className="hi">{t(lang, k).local}</span>
            <span className="en">{t(lang, k).en}</span>
          </li>
        ))}
      </ol>
    );
  }
  if (index === 3) {
    return (
      <>
        <p className="point">
          <span className="when-wide">The phone is on the right</span>
          <span className="when-stacked">The phone is just below</span>
        </p>
        <ol className="mini-steps" aria-label="The four demo steps">
          {MINI_KEYS.map((k, i) => (
            <li key={k}>
              <span className="mini-n">{i + 1}</span>
              <span>
                <span className="hi">{t(lang, k).local}</span>
                <span className="en">{t(lang, k).en}</span>
              </span>
            </li>
          ))}
        </ol>
      </>
    );
  }
  return null;
}

interface Props {
  lang: Lang;
  onLang: (lang: Lang) => void;
  runInProgress: boolean;
  onFinish: () => void;
  onSkip: () => void;
  onChapter: (index: number) => void;
}

export function Intro({ lang, onLang, runInProgress, onFinish, onSkip, onChapter }: Props) {
  const [index, setIndex] = useState(0);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const last = CHAPTERS.length - 1;
  const chapter = CHAPTERS[index];
  const head = t(lang, chapter.head);
  const body = BODY_KEYS.has(chapter.body) ? t(lang, chapter.body as CopyKey).en : chapter.body;
  const startCopy = t(lang, "intro.start");

  useEffect(() => onChapter(index), [index, onChapter]);

  const go = useCallback(
    (next: number, moveFocus = true) => {
      const clamped = Math.max(0, Math.min(last, next));
      if (clamped === index) return;
      setIndex(clamped);
      if (moveFocus) requestAnimationFrame(() => headingRef.current?.focus());
    },
    [index, last],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Escape") {
        e.preventDefault();
        onSkip();
      } else if (e.key === "ArrowRight") {
        go(index + 1);
      } else if (e.key === "ArrowLeft") {
        go(index - 1);
      } else if (e.key === "Enter") {
        const target = e.target as HTMLElement | null;
        if (target?.closest("button, a, input, textarea, select, summary")) return;
        e.preventDefault();
        if (index === last) onFinish();
        else go(index + 1);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, index, last, onFinish, onSkip]);

  return (
    <article className="intro" aria-label="Introduction" lang={lang}>
      <div className="intro-top">
        <span className="intro-count">
          Chapter {index + 1} of {CHAPTERS.length} · {chapter.title}
        </span>
        <button type="button" className="link-btn" onClick={onSkip}>
          Skip intro
        </button>
      </div>

      <div className="chapter" key={index}>
        <figure className={`chapter-art ${chapter.art ? "" : "is-point"}`}>
          {chapter.art ? <img src={chapter.art} alt={chapter.alt} width={800} height={500} /> : <PointArt />}
        </figure>
        <div className="chapter-text">
          {index === 0 && (
            <div className="lang-picker" role="radiogroup" aria-label="Language">
              {LANGS.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  role="radio"
                  aria-checked={lang === l.id}
                  className={`lang-opt ${lang === l.id ? "is-on" : ""}`}
                  onClick={() => onLang(l.id)}
                >
                  {l.label}
                </button>
              ))}
            </div>
          )}
          {index === 0 && (
            <span className="fiction-chip">
              <span className="hi">{t(lang, "intro.fiction").local}</span>
              <span className="en">{t(lang, "intro.fiction").en}</span>
            </span>
          )}
          <h2 className="chapter-hi" ref={headingRef} tabIndex={-1}>
            {head.local}
          </h2>
          <p className="chapter-en">{head.en}</p>
          <p className="chapter-body">{body}</p>
          {chapterExtra(index, lang)}
          {index === last && (
            <>
              <button type="button" className="btn btn-accent btn-big" onClick={onFinish}>
                <span className="hi">{startCopy.local}</span>
                <span className="en">{startCopy.en}</span>
              </button>
              {runInProgress && <p className="chapter-body">{t(lang, "intro.startNote").en}</p>}
            </>
          )}
        </div>
      </div>

      <div className="intro-nav">
        <button type="button" className="btn btn-ghost" onClick={() => go(index - 1)} disabled={index === 0}>
          Back
        </button>
        <nav aria-label="Intro progress">
          <ol className="pills">
            {CHAPTERS.map((c, i) => (
              <li key={c.title}>
                <button
                  type="button"
                  className={`pill ${i === index ? "is-current" : i < index ? "is-past" : ""}`}
                  aria-current={i === index ? "step" : undefined}
                  aria-label={`Chapter ${i + 1}: ${c.title}`}
                  onClick={() => go(i, false)}
                >
                  {i + 1}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        {index < last ? (
          <button type="button" className="btn btn-primary" onClick={() => go(index + 1)}>
            Next
          </button>
        ) : (
          <span className="intro-nav-spacer" aria-hidden="true" />
        )}
      </div>
    </article>
  );
}
