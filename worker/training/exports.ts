import { TRAINING_QUESTIONS, type TrainingAttempt } from '../../src/training-contract';
import { escapeHtml, reportDocument } from '../native/report-html';
import { csvEncode } from '../native/tabular';

const historyFields = ['course_id', 'course_version', 'status', 'score', 'created_at_utc', 'completed_at_utc'];

// csvEncode quotes CSV syntax. A separate prefix keeps spreadsheet formula
// markers inert even if an unexpected text value reaches a stored attempt.
function spreadsheetCell(value: string | number | null) {
  if (typeof value === 'string' && /^(?:[\t\r\n]|[\s\u0000-\u0020]*[=+\-@＝＋－＠])/.test(value)) {
    return "'" + value;
  }
  return value;
}

export function attemptHistoryCsv(attempts: TrainingAttempt[]) {
  return csvEncode(attempts.map(attempt => ({
    course_id: spreadsheetCell(attempt.courseId),
    course_version: spreadsheetCell(attempt.courseVersion),
    status: spreadsheetCell(attempt.status),
    score: spreadsheetCell(attempt.score),
    created_at_utc: spreadsheetCell(attempt.createdAt),
    completed_at_utc: spreadsheetCell(attempt.completedAt),
  })), historyFields);
}

export function attemptCsv(attempt: TrainingAttempt) {
  const { id, courseId, courseVersion, revision, createdAt, updatedAt, expiresAt, completedAt, status, score } = attempt;
  return csvEncode([{
    attempt_id: id,
    course_id: courseId,
    course_version: courseVersion,
    revision,
    created_at: createdAt,
    updated_at: updatedAt,
    expires_at: expiresAt,
    completed_at: completedAt,
    status,
    score,
    lesson_location: attempt.progress.location,
    visited_sections: attempt.progress.visited.join('|'),
    ...Object.fromEntries(TRAINING_QUESTIONS.map(question => [question, attempt.progress.answers[question]])),
  }]);
}

export function demoCertificate(attempt: TrainingAttempt) {
  const title = 'DEMO Training Certificate';
  return reportDocument(title, `
    <main>
      <h1>${title}</h1>
      <p>Anonymous learner completed Safe Data Import.</p>
      <dl>
        <dt>Course version</dt><dd>${escapeHtml(attempt.courseVersion)}</dd>
        <dt>Score</dt><dd>${escapeHtml(attempt.score)}/100</dd>
        <dt>Completed at (UTC)</dt><dd>${escapeHtml(attempt.completedAt)}</dd>
        <dt>Attempt</dt><dd>${escapeHtml(attempt.id)}</dd>
      </dl>
      <p>For demonstration only. This document carries no accreditation or professional qualification.</p>
    </main>`);
}
