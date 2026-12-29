import {
  TRAINING_CHOICES, TRAINING_COURSE_VERSION, TRAINING_LOCATIONS, TRAINING_QUESTIONS,
  type TrainingAnswers, type TrainingAttempt, type TrainingCommit, type TrainingLocation, type TrainingProgress,
} from './training-contract';

export const trainingAttemptsPath = '/lab-api/training/attempts';

export class TrainingRequestError extends Error {
  constructor(readonly status: number) {
    super('Training request failed (' + status + ')');
  }
}

export async function trainingRequest<T>(path: string, payload?: object): Promise<T> {
  const response = await fetch(path, {
    method: payload === undefined ? 'GET' : 'POST',
    ...(payload === undefined ? {} : {
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify(payload),
    }),
    signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new TrainingRequestError(response.status);
  return response.json();
}

/** Only fixed course identifiers and choice codes cross the persistence boundary. */
export function readTrainingProgress(location: string, suspendData: string) {
  const current = TRAINING_LOCATIONS.find(candidate => candidate === location);
  if (!current || suspendData.length > 512) return null;
  let data;
  try {
    data = JSON.parse(suspendData);
  } catch {
    return null;
  }
  if (!data || !Array.isArray(data.visited) || !data.answers || typeof data.answers !== 'object') return null;
  const visited = TRAINING_LOCATIONS.filter(candidate => candidate === current || data.visited.includes(candidate));
  const answers: TrainingAnswers = {};
  for (const question of TRAINING_QUESTIONS) {
    const choice = TRAINING_CHOICES.find(candidate => candidate === data.answers[question]);
    if (choice) answers[question] = choice;
  }
  return {progress: {location: current, visited, answers}, submitted: data.submitted === true};
}

type Draft = {progress: TrainingProgress; finish: boolean};
export type TrainingSaveState = 'ready' | 'pending' | 'saved' | 'retry' | 'conflict' | 'unavailable' | 'disconnected';
export type TrainingUpdate = {state: TrainingSaveState; attempt: TrainingAttempt};

// A route can unmount while the live tab is still delivering an accepted SCO
// command. Retain the queue in this tab, including its original operation ID.
const detachedQueues = new Map<string, TrainingQueue>();

function warnOnDetachedWrites(event: BeforeUnloadEvent) {
  if ([...detachedQueues.values()].some(queue => queue.hasUnconfirmed())) event.preventDefault();
}

function updateDetachedWarning() {
  if ([...detachedQueues.values()].some(queue => queue.hasUnconfirmed())) {
    window.addEventListener('beforeunload', warnOnDetachedWrites);
  } else {
    window.removeEventListener('beforeunload', warnOnDetachedWrites);
  }
}

export function takeDetachedTrainingQueue(savedAttempt: TrainingAttempt) {
  for (const [id, queue] of detachedQueues) {
    if (Date.parse(queue.confirmedAttempt().expiresAt) <= Date.now()) detachedQueues.delete(id);
  }
  const queue = detachedQueues.get(savedAttempt.id);
  detachedQueues.delete(savedAttempt.id);
  updateDetachedWarning();
  if (queue && (queue.hasUnconfirmed() || queue.confirmedAttempt().revision > savedAttempt.revision)) return queue;
}

const sameProgress = (left: TrainingProgress, right: TrainingProgress) =>
  left.location === right.location &&
  TRAINING_LOCATIONS.every(location => left.visited.includes(location) === right.visited.includes(location)) &&
  TRAINING_QUESTIONS.every(question => left.answers[question] === right.answers[question]);

/**
 * Serialize conditional writes. The in-flight operation is retained verbatim on
 * uncertain delivery. While it is in flight, newer SCO drafts can coalesce.
 */
export function createTrainingQueue(initial: TrainingAttempt) {
  let attempt = initial;
  let state: TrainingSaveState = 'ready';
  let discarded = false;
  let active: TrainingCommit | undefined;
  let waiting: Draft | undefined;
  let sending = false;
  const listeners = new Set<(value: TrainingUpdate) => void>();

  function publish(next: TrainingSaveState) {
    state = next;
    const value = {state, attempt};
    for (const listener of listeners) listener(value);
    if (detachedQueues.get(attempt.id) === queue) updateDetachedWarning();
  }

  async function send() {
    if (sending || state === 'disconnected' || state === 'conflict' || state === 'unavailable') return;
    if (!active && waiting) {
      const draft = waiting;
      waiting = undefined;
      active = {
        operationId: crypto.randomUUID(),
        expectedRevision: attempt.revision,
        courseVersion: TRAINING_COURSE_VERSION,
        ...draft,
      };
    }
    const operation = active;
    if (!operation) return;

    sending = true;
    publish('pending');
    try {
      const result = await trainingRequest<{attempt: TrainingAttempt}>(trainingAttemptsPath + '/' + attempt.id + '/commit', operation);
      if (discarded) return;
      // Replaying a delivered operation can return a later snapshot if another
      // tab wrote to the attempt. Do not advance queued drafts to that revision.
      if (result.attempt.revision !== operation.expectedRevision + 1) {
        publish('conflict');
        return;
      }
      attempt = result.attempt;
      active = undefined;
      if (waiting && !waiting.finish && sameProgress(waiting.progress, attempt.progress)) waiting = undefined;
      publish(waiting ? 'pending' : 'saved');
    } catch (error) {
      if (discarded) return;
      const status = error instanceof TrainingRequestError ? error.status : 0;
      const next = status === 409 ? 'conflict'
        : status >= 400 && status < 500 && status !== 408 && status !== 429 ? 'unavailable'
        : 'retry';
      publish(next);
      return;
    } finally {
      sending = false;
    }
    if (waiting) void send();
  }

  const queue = {
    commit(progress: TrainingProgress, finish: boolean) {
      if (attempt.status !== 'in_progress' || active?.finish || waiting?.finish || state === 'disconnected') return;
      const visited: TrainingLocation[] = TRAINING_LOCATIONS.filter(location =>
        progress.visited.includes(location) || attempt.progress.visited.includes(location) ||
        active?.progress.visited.includes(location) || waiting?.progress.visited.includes(location));
      const draft = {progress: {...progress, visited}, finish};
      const previous = waiting?.progress ?? active?.progress ?? attempt.progress;
      if (!finish && sameProgress(draft.progress, previous)) return;
      waiting = draft;
      if (state !== 'retry') void send();
    },
    retry() {
      if (state === 'retry') void send();
    },
    subscribe(listener: (value: TrainingUpdate) => void) {
      listeners.add(listener);
      listener({state, attempt});
      return () => listeners.delete(listener);
    },
    confirmedAttempt() { return attempt; },
    hasUnconfirmed() { return Boolean(active || waiting); },
    detach() {
      if (queue.hasUnconfirmed()) {
        detachedQueues.set(attempt.id, queue);
        updateDetachedWarning();
      }
    },
    discard() {
      discarded = true;
      state = 'disconnected';
      if (detachedQueues.get(attempt.id) === queue) {
        detachedQueues.delete(attempt.id);
        updateDetachedWarning();
      }
    },
  };
  return queue;
}

export type TrainingQueue = ReturnType<typeof createTrainingQueue>;
