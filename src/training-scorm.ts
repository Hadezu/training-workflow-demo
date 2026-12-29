import { Scorm12API } from 'scorm-again/scorm12';
import type { TrainingAttempt } from './training-contract';
import { readTrainingProgress, type TrainingQueue, type TrainingUpdate } from './training-client';

export function createTrainingScorm(attempt: TrainingAttempt, queue: TrainingQueue) {
  const api = new Scorm12API({autocommit: false, lmsCommitUrl: false, autoCompleteLessonStatus: false});
  api.loadFromJSON({
    cmi: {
      core: {
        lesson_location: attempt.progress.location,
        lesson_status: 'incomplete',
        entry: attempt.revision ? 'resume' : 'ab-initio',
      },
      suspend_data: JSON.stringify({visited: attempt.progress.visited, answers: attempt.progress.answers}),
    },
  });

  function capture() {
    return readTrainingProgress(api.cmi.core.lesson_location, api.cmi.suspend_data);
  }

  let finishingSnapshot: ReturnType<typeof capture> = null;
  let exit: string | undefined;
  let finish = false;
  let attached = true;
  const detachListeners = new Set<() => void>();
  // This SCORM field is write-only. Track it at the standard SDK event.
  api.on('LMSSetValue.cmi.core.exit', (_element, value) => { exit = value; });
  api.on('LMSCommit', () => {
    const draft = capture();
    if (attached && draft) queue.commit(draft.progress, false);
  });
  api.on('BeforeTerminate', () => {
    finishingSnapshot = capture();
    // A SCORM session may end without the learner submitting the quiz.
    finish = exit === '' && finishingSnapshot?.submitted === true;
  });
  api.on('LMSFinish', () => {
    if (attached && finishingSnapshot) queue.commit(finishingSnapshot.progress, finish);
  });

  // Optional acknowledgement channel for our own SCO. A portable LMS needs
  // only the standard eight methods and never depends on this extension.
  function subscribe(listener: (value: TrainingUpdate) => void) {
    const disconnected = () => listener({state: 'disconnected', attempt: queue.confirmedAttempt()});
    if (!attached) {
      disconnected();
      return () => {};
    }
    const unsubscribe = queue.subscribe(listener);
    function detachListener() {
      unsubscribe();
      disconnected();
    }
    detachListeners.add(detachListener);
    return () => {
      unsubscribe();
      detachListeners.delete(detachListener);
    };
  }

  return Object.assign(api, {
    trainingFlow: {subscribe, retry: () => { if (attached) queue.retry(); }},
    detachTrainingCourse() {
      attached = false;
      for (const listener of detachListeners) listener();
      detachListeners.clear();
    },
  });
}

export type TrainingScorm = ReturnType<typeof createTrainingScorm>;

declare global {
  interface Window { API?: TrainingScorm }
}
