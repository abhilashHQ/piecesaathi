import { useCallback, useEffect, useRef, useState } from "react";
import { api, isMock, type Health, type Sample, type State, type Turn, type TurnInput } from "./api";
import avatar from "./assets/story/avatar.svg";
import { Demo } from "./components/Demo";
import { Intro } from "./components/Intro";
import { Phone, type Busy } from "./components/Phone";
import { LANG_NAME, t, type Lang } from "./i18n";
import { useRecorder } from "./useRecorder";

const INTRO_KEY = "ps_intro_done";
const POINT_CHAPTER = 3;

function introDone(): boolean {
  try {
    return localStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
}

function rememberIntroDone() {
  try {
    localStorage.setItem(INTRO_KEY, "1");
  } catch {
    /* storage unavailable */
  }
}

function errorText(err: unknown): string {
  if (err instanceof Error) return err.message;
  return "Request failed";
}

function StatusChips({ health, failed, lang }: { health: Health | null; failed: boolean; lang: Lang }) {
  if (failed) {
    return (
      <ul className="chips">
        <li className="chip chip-bad">Server unreachable</li>
      </ul>
    );
  }
  if (!health) {
    return (
      <ul className="chips">
        <li className="chip">Checking voice…</li>
      </ul>
    );
  }
  return (
    <ul className="chips">
      <li className={`chip ${health.stt === "ready" ? "chip-ok" : "chip-bad"}`}>
        <span className="dot" />
        {t(lang, health.stt === "ready" ? "chip.stt.ready" : "chip.stt.unavailable").en}
      </li>
      <li className={`chip ${health.tts === "ready" ? "chip-ok" : "chip-bad"}`}>
        <span className="dot" />
        {t(lang, health.tts === "ready" ? "chip.tts.ready" : "chip.tts.unavailable").en}
      </li>
      <li className="chip chip-quiet">
        <span className="dot" />
        {health.cloud_voice === "configured" ? "Cloud voice: configured (unused)" : "Cloud voice: key not set (optional)"}
      </li>
    </ul>
  );
}

export function App({ session }: { session: string }) {
  const [state, setState] = useState<State | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [health, setHealth] = useState<Health | null>(null);
  const [healthFailed, setHealthFailed] = useState(false);
  const [samples, setSamples] = useState<Sample[] | null>(null);
  const [turn, setTurn] = useState<Turn | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>(null);
  const [playingSample, setPlayingSample] = useState<string | null>(null);
  const [compareLocal, setCompareLocal] = useState(false);
  const [opening, setOpening] = useState(false);
  const [introOpen, setIntroOpen] = useState(() => !introDone());
  const [introChapter, setIntroChapter] = useState(0);
  const [pickLang, setPickLang] = useState<Lang>("hi");
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<{ lang: Lang; message: string } | null>(null);
  const [newRowIds, setNewRowIds] = useState<Set<string>>(new Set());
  const audio = useRef<HTMLAudioElement | null>(null);
  const prevRows = useRef<Map<string, number> | null>(null);
  const gen = useRef(0);
  const pickTouched = useRef(false);
  const lang: Lang = state?.lang ?? "hi";

  const applyState = useCallback((next: State) => {
    const before = prevRows.current;
    const changed = new Set<string>();
    if (before) {
      for (const r of next.rows) if (before.get(r.id) !== r.amount_paise) changed.add(r.id);
    }
    prevRows.current = new Map(next.rows.map((r) => [r.id, r.amount_paise]));
    setState(next);
    if (changed.size) {
      setNewRowIds(changed);
      window.setTimeout(() => setNewRowIds(new Set()), 2600);
    }
  }, []);

  const loadAux = useCallback(
    async (next: Lang, g: number) => {
      const a = await api();
      a.health(next).then(
        (h) => {
          if (g !== gen.current) return;
          setHealth(h);
          setHealthFailed(false);
        },
        () => g === gen.current && setHealthFailed(true),
      );
      a.samples(session).then(
        (list) => g === gen.current && setSamples(list),
        () => g === gen.current && setSamples([]),
      );
    },
    [session],
  );

  const loadState = useCallback(async () => {
    const g = gen.current;
    try {
      const a = await api();
      const next = await a.state(session);
      if (g !== gen.current) return;
      applyState(next);
      setLoadError(null);
      loadAux(next.lang, g);
    } catch (err) {
      if (g !== gen.current) return;
      setLoadError(errorText(err));
      setHealthFailed(true);
    }
  }, [applyState, loadAux, session]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    if (state && !pickTouched.current) setPickLang(state.lang);
  }, [state]);

  const playUrl = useCallback((url: string, waitForEnd = false): Promise<void> => {
    audio.current?.pause();
    const el = new Audio(url);
    audio.current = el;
    const done = new Promise<void>((resolve) => {
      const finish = () => resolve();
      el.addEventListener("ended", finish, { once: true });
      el.addEventListener("error", finish, { once: true });
      el.addEventListener("pause", finish, { once: true });
      window.setTimeout(finish, 8000);
    });
    const started = el.play().catch(() => undefined);
    return waitForEnd ? Promise.all([started, done]).then(() => undefined) : started.then(() => undefined);
  }, []);

  const handleTurn = useCallback(
    (t: Turn) => {
      setTurn(t);
      applyState(t.state);
      if (t.reply.audio_url) playUrl(t.reply.audio_url);
    },
    [applyState, playUrl],
  );

  const sendTurn = useCallback(
    async (input: TurnInput) => {
      const g = gen.current;
      setBusy("sending");
      setError(null);
      try {
        const a = await api();
        const result = await a.turn(session, input);
        if (g === gen.current) handleTurn(result);
      } catch (err) {
        if (g === gen.current) setError(`Couldn't reach the recognizer: ${errorText(err)}`);
      } finally {
        if (g === gen.current) setBusy(null);
      }
    },
    [handleTurn, session],
  );

  const recorder = useRecorder((blob) => sendTurn({ audio: blob }));
  const cancelRecording = recorder.cancel;

  const onSample = async (s: Sample) => {
    const g = gen.current;
    setBusy("sample");
    setPlayingSample(s.id);
    await playUrl(s.url, true);
    if (g !== gen.current) return;
    setPlayingSample(null);
    await sendTurn({ sample_id: s.id });
  };

  const onConfirm = async (answer: "yes" | "no") => {
    const pending = state?.dialog.pending;
    if (!pending) return;
    const g = gen.current;
    setBusy("confirm");
    setError(null);
    try {
      const a = await api();
      const result = await a.confirm(session, pending.proposal_id, answer);
      if (g === gen.current) handleTurn(result);
    } catch (err) {
      if (g === gen.current) setError(`Couldn't save: ${errorText(err)}`);
    } finally {
      if (g === gen.current) setBusy(null);
    }
  };

  const onOpenCompare = async () => {
    const g = gen.current;
    setCompareLocal(true);
    setOpening(true);
    try {
      const a = await api();
      const next = await a.compareOpened(session);
      if (g === gen.current) applyState(next);
    } catch (err) {
      if (g === gen.current) setError(`Couldn't record that step: ${errorText(err)}`);
    } finally {
      if (g === gen.current) setOpening(false);
    }
  };

  const finishIntro = useCallback(() => {
    rememberIntroDone();
    setIntroOpen(false);
  }, []);

  const startRun = useCallback(
    async (next: Lang) => {
      const g = ++gen.current;
      setResetting(true);
      setResetError(null);
      cancelRecording();
      audio.current?.pause();
      setPlayingSample(null);
      setBusy(null);
      setError(null);
      try {
        const a = await api();
        const fresh = await a.reset(session, next);
        if (g !== gen.current) return;
        prevRows.current = null;
        applyState(fresh);
        setTurn(null);
        setCompareLocal(false);
        setOpening(false);
        setNewRowIds(new Set());
        setLoadError(null);
        setSamples(null);
        setHealth(null);
        setHealthFailed(false);
        pickTouched.current = false;
        setPickLang(fresh.lang);
        finishIntro();
        loadAux(fresh.lang, g);
      } catch (err) {
        if (g === gen.current) setResetError({ lang: next, message: errorText(err) });
      } finally {
        if (g === gen.current) setResetting(false);
      }
    },
    [applyState, cancelRecording, finishIntro, loadAux, session],
  );

  const onPickLang = (next: Lang) => {
    pickTouched.current = true;
    setPickLang(next);
  };

  const openParchi = () => {
    window.location.assign(`/parchi?session=${encodeURIComponent(session)}`);
  };

  const onSkip = () => {
    if (state && pickTouched.current && pickLang !== state.lang) startRun(pickLang);
    else finishIntro();
  };

  const replayIntro = () => {
    pickTouched.current = false;
    if (state) setPickLang(state.lang);
    setIntroChapter(0);
    setIntroOpen(true);
  };

  const runInProgress = state
    ? state.mission.steps.some((st) => st.done) || state.dialog.state !== "IDLE" || state.rows.some((r) => r.source !== "seed")
    : false;

  const findDone = state?.mission.steps.find((s) => s.id === "find_difference")?.done ?? false;
  const compareOpen = compareLocal || findDone;
  const brand = t(lang, "brand.name");
  const loading = t(lang, "app.loading");

  return (
    <div className="app" inert={resetting} aria-busy={resetting}>
      <header className="topbar">
        <div className="brand">
          <img src={avatar} alt="" width={32} height={32} className="brand-avatar" />
          <span className="brand-name">
            <span className="brand-hi">{brand.local}</span>
            <span className="brand-en">{brand.en}</span>
          </span>
        </div>
        <StatusChips health={health} failed={healthFailed} lang={lang} />
        <div className="topbar-actions">
          {isMock && <span className="chip chip-mock">MOCK DATA</span>}
          <button type="button" className="btn btn-ghost btn-sm" onClick={replayIntro} disabled={introOpen}>
            <span className="hi">{t(lang, "action.replay").local}</span>
            <span className="en">{t(lang, "action.replay").en}</span>
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={openParchi}>
            <span className="hi">{t(lang, "action.parchi").local}</span>
            <span className="en">{t(lang, "action.parchi").en}</span>
          </button>
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => startRun(state?.lang ?? pickLang)}>
            <span className="hi">{t(lang, "action.reset").local}</span>
            <span className="en">{t(lang, "action.reset").en}</span>
          </button>
        </div>
      </header>

      {resetting && (
        <p className="loading" role="status">
          Starting a fresh run…
        </p>
      )}

      {resetError && (
        <p className="alert alert-wide" role="alert">
          <span className="en">
            Couldn't start a fresh {LANG_NAME[resetError.lang]} run: {resetError.message}.
          </span>
          <button type="button" className="link-btn" onClick={() => startRun(resetError.lang)}>
            Try again
          </button>
        </p>
      )}

      {loadError && (
        <p className="alert alert-wide" role="alert">
          <span className="en">Couldn't load the khata: {loadError}.</span>
          <button type="button" className="link-btn" onClick={loadState}>
            Try again
          </button>
        </p>
      )}

      <main className="stage">
        <div className="content">
          {introOpen ? (
            <Intro
              lang={pickLang}
              onLang={onPickLang}
              runInProgress={runInProgress}
              onFinish={() => startRun(pickLang)}
              onSkip={onSkip}
              onChapter={setIntroChapter}
            />
          ) : state ? (
            <Demo
              state={state}
              turn={turn}
              error={error}
              issue={recorder.issue}
              samples={samples}
              busy={busy !== null || recorder.phase !== "idle"}
              playingSample={playingSample}
              compareOpen={compareOpen}
              opening={opening}
              onSample={onSample}
              onReplay={() => turn?.reply.audio_url && playUrl(turn.reply.audio_url)}
              onOpenCompare={onOpenCompare}
              onOpenParchi={openParchi}
            />
          ) : (
            !loadError && <p className="loading">{`${loading.local} · ${loading.en}`}</p>
          )}
        </div>
        <aside className="phone-col" aria-label="Phone">
          {state && (
            <Phone
              state={state}
              newRowIds={newRowIds}
              phase={recorder.phase}
              elapsed={recorder.elapsed}
              level={recorder.level}
              issue={recorder.issue}
              busy={busy}
              reply={turn?.reply ?? null}
              locked={introOpen}
              pointed={introOpen && introChapter === POINT_CHAPTER}
              onSkipIntro={onSkip}
              onMicStart={recorder.start}
              onMicStop={recorder.stop}
              onConfirm={onConfirm}
            />
          )}
          <p className="phone-caption">Shabana's phone · a fictional example</p>
        </aside>
      </main>
    </div>
  );
}
