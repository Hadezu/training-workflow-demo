export const TRAINING_COURSE_ID = 'safe-data-import';
export const TRAINING_COURSE_VERSION = '1.0';
export const TRAINING_PASS_SCORE = 80;
export const TRAINING_LOCATIONS = ['intro', 'review', 'quiz'] as const;
export const TRAINING_QUESTIONS = ['q1', 'q2', 'q3', 'q4', 'q5'] as const;
export const TRAINING_CHOICES = ['a', 'b', 'c'] as const;
export const TRAINING_HISTORY_PATH = '/lab-api/training/attempts/history.csv';
export const TRAINING_HISTORY_FILENAME = 'training-attempt-history.csv';

export type TrainingLocation = (typeof TRAINING_LOCATIONS)[number];
export type TrainingQuestion = (typeof TRAINING_QUESTIONS)[number];
export type TrainingChoice = (typeof TRAINING_CHOICES)[number];
export type TrainingAnswers = Partial<Record<TrainingQuestion, TrainingChoice>>;
export type TrainingStatus = 'in_progress' | 'passed' | 'failed';

export interface TrainingProgress {
  location: TrainingLocation;
  visited: TrainingLocation[];
  answers: TrainingAnswers;
}

export interface TrainingCommit {
  operationId: string;
  expectedRevision: number;
  courseVersion: typeof TRAINING_COURSE_VERSION;
  progress: TrainingProgress;
  finish: boolean;
}

export interface TrainingHistoryEntry {
  revision: number;
  at: string;
  event: 'started' | 'saved' | 'completed';
}

export interface TrainingAttempt {
  id: string;
  courseId: typeof TRAINING_COURSE_ID;
  courseVersion: typeof TRAINING_COURSE_VERSION;
  revision: number;
  createdAt: string;
  updatedAt: string;
  expiresAt: string;
  progress: TrainingProgress;
  status: TrainingStatus;
  score: number | null;
  completedAt: string | null;
  history: TrainingHistoryEntry[];
}

export interface TrainingQuizReview {
  answers: Array<{
    question: TrainingQuestion;
    selected: TrainingChoice;
    expected: TrainingChoice;
  }>;
}
