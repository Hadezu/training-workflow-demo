import { TRAINING_QUESTIONS, type TrainingAttempt } from '../../src/training-contract';
import { escapeHtml, reportDocument } from '../native/report-html';
import { csvEncode } from '../native/tabular';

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
