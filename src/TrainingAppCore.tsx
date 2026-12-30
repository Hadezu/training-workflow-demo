import { useEffect, useRef, useState } from 'react';
import {
  createTrainingQueue, takeDetachedTrainingQueue, trainingAttemptsPath, trainingRequest, TrainingRequestError,
  type TrainingQueue, type TrainingSaveState,
} from './training-client';
import { trainingCopy, trainingCoursePath, trainingQuizCopy } from './training-copy';
import {
  TRAINING_HISTORY_FILENAME, TRAINING_HISTORY_PATH, TRAINING_LOCATIONS,
  type TrainingAttempt, type TrainingQuizReview,
} from './training-contract';
import './training.css';

type TrainingLocale = keyof typeof trainingCopy;
type LoadScorm = typeof import('./training-scorm');

type ReviewState = {status: 'idle' | 'loading' | 'error' | 'unavailable'} |
  {status: 'ready'; review: TrainingQuizReview};

function QuizReview({attemptPath, locale}: {attemptPath: string; locale: TrainingLocale}) {
  const c = trainingQuizCopy[locale];
  const [expanded, setExpanded] = useState(false);
  const [result, setResult] = useState<ReviewState>({status: 'idle'});

  async function loadReview() {
    setResult({status: 'loading'});
    try {
      const review = await trainingRequest<TrainingQuizReview>(attemptPath + '/review');
      setResult({status: 'ready', review});
    } catch (error) {
      setResult({status: error instanceof TrainingRequestError && error.status === 404 ? 'unavailable' : 'error'});
    }
  }

  return <div className="training-review">
    <button type="button" className="training-button" aria-expanded={expanded} aria-controls="training-quiz-review"
      onClick={() => {
        setExpanded(!expanded);
        if (!expanded && result.status === 'idle') void loadReview();
      }}>{c.open}</button>
    <section id="training-quiz-review" aria-labelledby="training-quiz-heading" hidden={!expanded}>
      <h3 id="training-quiz-heading">{c.title}</h3>
      {result.status === 'loading' && <p role="status">{c.loading}</p>}
      {result.status === 'error' && <>
        <p role="alert">{c.loadError}</p>
        <button type="button" className="training-button" onClick={() => void loadReview()}>{c.retry}</button>
      </>}
      {result.status === 'unavailable' && <p role="alert">{c.unavailable}</p>}
      {result.status === 'ready' && <ol>{result.review.answers.map(({question, selected, expected}) => {
        const detail = c.questions[question];
        const correct = selected === expected;
        return <li key={question}>
          <div className="training-review-line">
            <h4>{detail.topic}</h4>
            <span className="training-review-outcome" data-correct={correct}>{correct ? c.correct : c.incorrect}</span>
          </div>
          <dl>
            <div><dt>{c.selected}</dt><dd>{detail.options[selected]}</dd></div>
            {!correct && <div><dt>{c.expected}</dt><dd>{detail.options[expected]}</dd></div>}
          </dl>
          <p>{detail.why}</p>
        </li>;
      })}</ol>}
    </section>
  </div>;
}

export default function TrainingAppCore({locale}: {locale: TrainingLocale}) {
  const c = trainingCopy[locale];
  const [attempts, setAttempts] = useState<TrainingAttempt[]>([]);
  const [attempt, setAttempt] = useState<TrainingAttempt>();
  const [state, setState] = useState<TrainingSaveState>('ready');
  const [busy, setBusy] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [historyDownload, setHistoryDownload] = useState<'ready' | 'pending' | 'error'>('ready');
  const [playerError, setPlayerError] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [player, setPlayer] = useState<LoadScorm>();
  const queue = useRef<TrainingQueue>(null);
  const unsubscribe = useRef<() => void>(null);
  const courseWindow = useRef<Window>(null);
  const alive = useRef(false);
  const formatter = new Intl.DateTimeFormat(locale, {dateStyle: 'short', timeStyle: 'short'});

  function releasePlayer(discard = false) {
    unsubscribe.current?.();
    unsubscribe.current = null;
    window.API?.detachTrainingCourse();
    if (discard) queue.current?.discard();
    else queue.current?.detach();
    queue.current = null;
    courseWindow.current = null;
    delete window.API;
  }

  function observeQueue(next: TrainingQueue) {
    queue.current = next;
    unsubscribe.current = next.subscribe(({state: nextState, attempt: nextAttempt}) => {
      setState(nextState);
      setAttempt(nextAttempt);
      record(nextAttempt);
    });
  }

  function showAttempt(next: TrainingAttempt | undefined) {
    setAttempt(next);
    setState('ready');
    setBlocked(false);
    if (!next) return;
    const detached = takeDetachedTrainingQueue(next);
    if (detached) observeQueue(detached);
  }

  async function loadAttempts(preferred?: string, discard = false) {
    setBusy(true);
    setLoadError(false);
    try {
      const {attempts: list} = await trainingRequest<{attempts: TrainingAttempt[]}>(trainingAttemptsPath);
      if (!alive.current) return;
      releasePlayer(discard);
      setAttempts(list);
      showAttempt(list.find(item => item.id === preferred) ?? list[0]);
    } catch {
      if (alive.current) setLoadError(true);
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  useEffect(() => {
    alive.current = true;
    void loadAttempts();
    let active = true;
    import('./training-scorm').then(
      runtime => { if (active) setPlayer(runtime); },
      () => { if (active) setPlayerError(true); },
    );
    function warn(event: BeforeUnloadEvent) {
      if (queue.current?.hasUnconfirmed()) event.preventDefault();
    }
    const hide = () => releasePlayer();
    window.addEventListener('beforeunload', warn);
    window.addEventListener('pagehide', hide);
    return () => {
      alive.current = false;
      active = false;
      window.removeEventListener('beforeunload', warn);
      window.removeEventListener('pagehide', hide);
      releasePlayer();
    };
  }, []);

  function select(next: TrainingAttempt) {
    releasePlayer();
    showAttempt(next);
  }

  function record(next: TrainingAttempt) {
    setAttempts(items => [next, ...items.filter(item => item.id !== next.id)]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 30));
  }

  async function createAttempt() {
    setBusy(true);
    setLoadError(false);
    try {
      const {attempt: next} = await trainingRequest<{attempt: TrainingAttempt}>(trainingAttemptsPath, {});
      if (!alive.current) return;
      record(next);
      select(next);
    } catch {
      if (alive.current) setLoadError(true);
    } finally {
      if (alive.current) setBusy(false);
    }
  }

  async function downloadHistory() {
    if (historyDownload === 'pending') return;
    setHistoryDownload('pending');
    try {
      const response = await fetch(TRAINING_HISTORY_PATH, { signal: AbortSignal.timeout(12000) });
      if (!response.ok || response.headers.get('content-type')?.split(';')[0] !== 'text/csv') {
        throw new Error('Training history download failed');
      }
      const file = await response.blob();
      if (!alive.current) return;
      const url = URL.createObjectURL(file);
      const link = document.createElement('a');
      link.href = url;
      link.download = TRAINING_HISTORY_FILENAME;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setHistoryDownload('ready');
    } catch {
      if (alive.current) setHistoryDownload('error');
    }
  }

  function launch() {
    if (!attempt || !player || attempt.status !== 'in_progress') return;
    if (courseWindow.current && !courseWindow.current.closed && window.API && !window.API.isTerminated()) {
      courseWindow.current.focus();
      return;
    }
    window.API?.detachTrainingCourse();
    const current = queue.current ?? createTrainingQueue(attempt);
    if (!queue.current) observeQueue(current);
    window.API = player.createTrainingScorm(attempt, current);
    // Same-origin popup opened directly by the button so standard opener API
    // discovery works without changing the site's framing policy.
    courseWindow.current = window.open(trainingCoursePath + '?lang=' + locale, '_blank');
    setBlocked(!courseWindow.current);
  }

  const needsReload = state === 'conflict' || state === 'unavailable';
  const unconfirmed = state !== 'ready' && state !== 'saved';
  const finished = attempt && attempt.status !== 'in_progress';
  const saveLabel = finished ? c.confirmed : state === 'retry' ? c.retryStatus : c[state];
  const result = attempt && (attempt.score === null ? c.status[attempt.status] :
    c.status[attempt.status] + ' · ' + attempt.score + ' / 100');
  const attemptPath = attempt ? trainingAttemptsPath + '/' + attempt.id : '';

  return <div className="training-app">
    <header className="training-heading">
      <p className="training-kicker">Training Flow · SCORM 1.2</p>
      <h1>{c.title}</h1>
      <p>{c.intro}</p>
    </header>
    <div className="training-grid">
      <section className="training-panel" aria-labelledby="training-attempt">
        <div className="training-panel-head">
          <h2 id="training-attempt">{c.section}</h2>
          <button type="button" className={attempt && attempt.status !== 'failed' ? 'training-button' : 'training-button training-primary'}
            onClick={createAttempt} disabled={busy || unconfirmed}>{c.newAttempt}</button>
        </div>
        <p className="training-note">{c.privacy}</p>
        {loadError && <p className="training-notice" role="alert">{c.serviceError}{' '}
          <button type="button" className="training-button" onClick={() => void loadAttempts(attempt?.id)} disabled={busy}>{c.retryLoad}</button>
        </p>}
        {!attempt && <p role="status">{busy ? c.loading : c.empty}</p>}
        {attempt && <>
          <dl className="training-facts">
            <div>
              <dt>{c.visited}</dt>
              <dd>{attempt.progress.visited.length} / {TRAINING_LOCATIONS.length}</dd>
            </div>
            <div>
              <dt>{c.checkpoint}</dt>
              <dd>{c.locations[attempt.progress.location]}</dd>
            </div>
            <div>
              <dt>{c.updated}</dt>
              <dd><time dateTime={attempt.updatedAt}>{formatter.format(new Date(attempt.updatedAt))}</time></dd>
            </div>
          </dl>
          <div className="training-result" data-result={attempt.status}>
            <strong data-testid="training-result">{result}</strong>
            {attempt.status === 'in_progress' && <p>{c.noResult}</p>}
            {attempt.status === 'failed' && <p>{c.tryAgainHint}</p>}
          </div>
          <p data-testid="training-save-status" className="training-save" data-state={finished ? 'saved' : state} role="status" aria-atomic="true">{saveLabel}</p>
          {attempt.status === 'in_progress' && <>
            <div className="training-actions">
              <button type="button" className="training-button training-primary" onClick={launch}
                disabled={!player || busy || unconfirmed}>{attempt.revision ? c.resume : c.open}</button>
              {state === 'retry' && <button type="button" className="training-button" onClick={() => queue.current?.retry()}>{c.retry}</button>}
              {needsReload && <button type="button" className="training-button" disabled={busy}
                onClick={() => void loadAttempts(attempt.id, true)}>{c.refresh}</button>}
            </div>
            <p className="training-note">{needsReload ? c.refreshHint : c.player}</p>
            {!player && !playerError && <p role="status">{c.runtimeLoading}</p>}
            {playerError && <p className="training-notice" role="alert">{c.runtimeError}</p>}
            {blocked && <p className="training-notice" role="alert">{c.popup}</p>}
          </>}
          {finished && <>
            <div className="training-actions">
              <a className="training-button" href={attemptPath + '/report.csv'} download>{c.report}</a>
              {attempt.status === 'passed' && <a className="training-button training-primary"
                href={attemptPath + '/certificate.html'} target="_blank" rel="noopener">{c.certificate}</a>}
            </div>
            <QuizReview key={attempt.id} attemptPath={attemptPath} locale={locale}/>
          </>}
        </>}
      </section>
      <section className="training-panel training-history" aria-labelledby="training-history">
        <h2 id="training-history">{c.history}</h2>
        {attempts.length ? <>
          <p className="training-note">{c.historyLimit}</p>
          <div className="training-actions">
            <button type="button" className="training-button" onClick={() => void downloadHistory()}
              aria-disabled={historyDownload === 'pending'}>
              {historyDownload === 'pending' ? c.historyDownloading : c.historyDownload}
            </button>
          </div>
          {historyDownload === 'error' && <p className="training-notice" role="alert">{c.historyDownloadError}</p>}
          <ul>{attempts.map(item => <li key={item.id}>
            <button type="button" className="training-history-item" aria-pressed={attempt?.id === item.id}
              disabled={busy || unconfirmed} onClick={() => { if (attempt?.id !== item.id) select(item); }}>
              <span><time dateTime={item.createdAt}>{formatter.format(new Date(item.createdAt))}</time>
                <small className="training-note">{item.id.slice(-8)}</small></span>
              <span>{c.status[item.status]}{item.score === null ? '' : ' · ' + item.score + ' / 100'}</span>
            </button>
          </li>)}</ul>
        </> : !busy && <p className="training-note">{c.emptyHistory}</p>}
      </section>
    </div>
  </div>;
}
