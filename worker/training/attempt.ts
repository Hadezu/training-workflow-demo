import {
  TRAINING_CHOICES,
  TRAINING_COURSE_ID,
  TRAINING_COURSE_VERSION,
  TRAINING_LOCATIONS,
  TRAINING_PASS_SCORE,
  TRAINING_QUESTIONS,
  type TrainingAnswers,
  type TrainingAttempt,
  type TrainingCommit,
  type TrainingProgress,
  type TrainingQuizReview,
} from '../../src/training-contract';

export const TRAINING_HISTORY_LIMIT = 30;

const correctAnswers = { q1: 'b', q2: 'c', q3: 'a', q4: 'b', q5: 'c' } as const;
const operationIdPattern = /^[A-Za-z0-9_-]{1,64}$/;

export class TrainingError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message);
  }
}

export interface StoredAttempt {
  attempt: TrainingAttempt;
  receipts: TrainingCommit[];
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function hasExactKeys(data: Record<string, unknown>, keys: string[]) {
  return Object.keys(data).length === keys.length && keys.every(key => Object.hasOwn(data, key));
}

function isMember<T extends string>(choices: readonly T[], value: unknown): value is T {
  return typeof value === 'string' && choices.some(choice => choice === value);
}

export function isEmptyObject(value: unknown) {
  return isRecord(value) && Object.keys(value).length === 0;
}

export function parseCommit(input: unknown): TrainingCommit {
  const invalid = () => new TrainingError(422, 'invalid_commit', 'Send the documented progress and commit fields.');
  if (!isRecord(input) || !hasExactKeys(input, ['operationId', 'expectedRevision', 'courseVersion', 'progress', 'finish'])) {
    throw invalid();
  }
  const { operationId, expectedRevision, courseVersion, progress, finish } = input;
  if (typeof operationId !== 'string' || !operationIdPattern.test(operationId) ||
      typeof expectedRevision !== 'number' || !Number.isSafeInteger(expectedRevision) || expectedRevision < 0 ||
      courseVersion !== TRAINING_COURSE_VERSION || typeof finish !== 'boolean') {
    throw invalid();
  }
  if (!isRecord(progress) || !hasExactKeys(progress, ['location', 'visited', 'answers'])) throw invalid();
  const { location, visited, answers } = progress;
  if (!isMember(TRAINING_LOCATIONS, location) || !Array.isArray(visited) ||
      visited.length === 0 || visited.length > TRAINING_LOCATIONS.length ||
      !visited.every(item => isMember(TRAINING_LOCATIONS, item)) ||
      new Set(visited).size !== visited.length || !visited.includes(location) ||
      !isRecord(answers) || Object.entries(answers).some(([question, answer]) =>
        !isMember(TRAINING_QUESTIONS, question) || !isMember(TRAINING_CHOICES, answer))) {
    throw invalid();
  }

  // Canonical field order makes a wire retry independent of JSON key order.
  const orderedAnswers: TrainingAnswers = {};
  for (const question of TRAINING_QUESTIONS) {
    const answer = answers[question];
    if (isMember(TRAINING_CHOICES, answer)) orderedAnswers[question] = answer;
  }
  return {
    operationId, expectedRevision, courseVersion,
    progress: { location, visited: TRAINING_LOCATIONS.filter(item => visited.includes(item)), answers: orderedAnswers },
    finish,
  };
}

export function startAttempt(id: string, createdAt: string, expiresAt: string): StoredAttempt {
  return {
    attempt: {
      id,
      courseId: TRAINING_COURSE_ID,
      courseVersion: TRAINING_COURSE_VERSION,
      revision: 0,
      createdAt,
      updatedAt: createdAt,
      expiresAt,
      progress: { location: 'intro', visited: ['intro'], answers: {} },
      status: 'in_progress',
      score: null,
      completedAt: null,
      history: [{ revision: 0, at: createdAt, event: 'started' }],
    },
    receipts: [],
  };
}

export function isReplay(stored: StoredAttempt, command: TrainingCommit): boolean {
  const prior = stored.receipts.find(receipt => receipt.operationId === command.operationId);
  if (!prior) return false;
  if (JSON.stringify(prior) !== JSON.stringify(command)) {
    throw new TrainingError(409, 'operation_conflict', 'This operation ID was already used with different progress.');
  }
  return true;
}

export function revisionConflict() {
  return new TrainingError(409, 'revision_conflict', 'The attempt changed. Reload the latest saved progress.');
}

function grade(progress: TrainingProgress) {
  if (progress.location !== 'quiz' || progress.visited.length !== TRAINING_LOCATIONS.length ||
      Object.keys(progress.answers).length !== TRAINING_QUESTIONS.length) {
    throw new TrainingError(422, 'incomplete_quiz', 'Visit all three sections and answer all five questions.');
  }
  const correct = TRAINING_QUESTIONS.filter(question => progress.answers[question] === correctAnswers[question]).length;
  return (correct * 100) / TRAINING_QUESTIONS.length;
}

export function readQuizReview(attempt: TrainingAttempt): TrainingQuizReview | undefined {
  if ((attempt.status !== 'passed' && attempt.status !== 'failed') ||
      attempt.courseId !== TRAINING_COURSE_ID || attempt.courseVersion !== TRAINING_COURSE_VERSION) return;
  const answers: TrainingQuizReview['answers'] = [];
  for (const question of TRAINING_QUESTIONS) {
    const selected = attempt.progress.answers[question];
    if (!isMember(TRAINING_CHOICES, selected)) return;
    answers.push({ question, selected, expected: correctAnswers[question] });
  }
  return { answers };
}

export function applyCommit(stored: StoredAttempt, command: TrainingCommit, at: string): StoredAttempt {
  const { attempt } = stored;
  if (attempt.status !== 'in_progress') {
    throw new TrainingError(409, 'attempt_finished', 'The completed attempt is read-only.');
  }
  if (attempt.revision !== command.expectedRevision) throw revisionConflict();
  if (attempt.progress.visited.some(visited => !command.progress.visited.includes(visited))) {
    throw new TrainingError(422, 'visited_regression', 'Keep the sections already visited in this attempt.');
  }
  const score = command.finish ? grade(command.progress) : null;
  const revision = attempt.revision + 1;
  return {
    attempt: {
      ...attempt,
      revision,
      updatedAt: at,
      progress: command.progress,
      score,
      status: score === null ? 'in_progress' : score >= TRAINING_PASS_SCORE ? 'passed' : 'failed',
      completedAt: command.finish ? at : null,
      history: [
        ...attempt.history.slice(1 - TRAINING_HISTORY_LIMIT),
        { revision, at, event: command.finish ? 'completed' : 'saved' },
      ],
    },
    receipts: [...stored.receipts.slice(1 - TRAINING_HISTORY_LIMIT), command],
  };
}
