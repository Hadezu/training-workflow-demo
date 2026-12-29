import { RETENTION_SECONDS } from '../native/storage';
import { startAttempt, TRAINING_HISTORY_LIMIT, type StoredAttempt } from './attempt';

const trainingLab = 'training';

interface StoredRow {
  stored: StoredAttempt;
  serialized: string;
}

export class TrainingRepository {
  constructor(private readonly db: D1Database, private readonly session: string) {}

  async list() {
    const { results } = await this.db.prepare(
      'SELECT report FROM demo_runs WHERE session_id=? AND lab=? AND created_at>? ORDER BY created_at DESC,rowid DESC LIMIT ?',
    ).bind(this.session, trainingLab, this.cutoff(), TRAINING_HISTORY_LIMIT).all<{ report: string }>();
    return results.map(({ report }) => (JSON.parse(report) as StoredAttempt).attempt);
  }

  async get(id: string): Promise<StoredRow | null> {
    const row = await this.db.prepare(
      'SELECT report FROM demo_runs WHERE session_id=? AND run_id=? AND lab=? AND created_at>?',
    ).bind(this.session, id, trainingLab, this.cutoff()).first<{ report: string }>();
    return row ? { serialized: row.report, stored: JSON.parse(row.report) as StoredAttempt } : null;
  }

  async create() {
    const now = Math.floor(Date.now() / 1000);
    const id = 'TRN-' + crypto.randomUUID();
    const stored = startAttempt(id, isoTime(now), isoTime(now + RETENTION_SECONDS));
    const result = await this.db.prepare(
      'INSERT INTO demo_runs (session_id,run_id,lab,report,created_at) VALUES (?,?,?,?,?)',
    ).bind(this.session, id, trainingLab, JSON.stringify(stored), now).run();
    if (result.meta.changes !== 1) throw new Error('Training attempt was not inserted');
    return stored.attempt;
  }

  async replace(previous: StoredRow, next: StoredAttempt) {
    const result = await this.db.prepare(
      'UPDATE demo_runs SET report=? WHERE session_id=? AND run_id=? AND lab=? AND created_at>? AND report=?',
    ).bind(JSON.stringify(next), this.session, previous.stored.attempt.id, trainingLab, this.cutoff(), previous.serialized).run();
    return result.meta.changes === 1;
  }

  private cutoff() {
    return Math.floor(Date.now() / 1000) - RETENTION_SECONDS;
  }
}

const isoTime = (seconds: number) => new Date(seconds * 1000).toISOString();
