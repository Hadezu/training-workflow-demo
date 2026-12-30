import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../worker';
import { cleanupTrainingStorage } from '../worker/native/storage';
import {
  TRAINING_COURSE_VERSION,
  type TrainingAttempt,
  type TrainingCommit,
  type TrainingProgress,
} from './training-contract';

const origin = 'https://training.example';
const path = '/lab-api/training/attempts';
const startTime = Date.UTC(2026, 11, 29);
const fullProgress: TrainingProgress = {
  location: 'quiz',
  visited: ['intro', 'review', 'quiz'],
  answers: { q1: 'b', q2: 'c', q3: 'a', q4: 'b', q5: 'c' },
};

function command(operationId: string, expectedRevision = 0, progress = fullProgress, finish = false): TrainingCommit {
  return { operationId, expectedRevision, courseVersion: TRAINING_COURSE_VERSION, progress, finish };
}

describe('training via Worker, lab gateway and SQLite', () => {
  let sqlite: DatabaseSync;
  let db: D1Database;
  let now: number;
  const allow = { limit: async () => ({ success: true }) };

  beforeEach(() => {
    now = startTime;
    vi.spyOn(Date, 'now').mockImplementation(() => now);
    sqlite = new DatabaseSync(':memory:');
    sqlite.exec(readFileSync(new URL('../backend/cloudflare/migrations/0001_demo_runs.sql', import.meta.url), 'utf8'));
    db = {
      prepare(sql: string) {
        const statement = sqlite.prepare(sql);
        return {
          bind(...args: Array<string | number>) {
            return {
              async first() { return statement.get(...args) ?? null; },
              async all() { return { results: statement.all(...args), success: true }; },
              async run() {
                const { changes } = statement.run(...args);
                return { success: true, meta: { changes: Number(changes) } };
              },
            };
          },
        };
      },
    } as D1Database;
  });

  afterEach(() => {
    sqlite.close();
    vi.restoreAllMocks();
  });

  function request(suffix = '', options: RequestInit = {}) {
    const request = new Request(origin + path + suffix, options);
    const env: Pick<Env, 'DB' | 'LAB_READS' | 'LAB_MUTATIONS'> = { DB: db, LAB_READS: allow, LAB_MUTATIONS: allow };
    return worker.fetch(request, env as Env);
  }

  function post(suffix: string, body: unknown, cookie?: string, headers: HeadersInit = {}) {
    const merged = new Headers({ origin, 'content-type': 'application/json' });
    if (cookie) merged.set('cookie', cookie);
    new Headers(headers).forEach((value, name) => merged.set(name, value));
    return request(suffix, { method: 'POST', headers: merged, body: JSON.stringify(body) });
  }

  async function create(cookie?: string) {
    const res = await post('', {}, cookie);
    expect(res.status).toBe(201);
    const { attempt } = await res.json() as { attempt: TrainingAttempt };
    expect(res.headers.get('location')).toBe(path + '/' + attempt.id);
    return { attempt, cookie: cookie ?? res.headers.get('set-cookie')!.split(';')[0] };
  }

  async function read(suffix: string, cookie: string) {
    return await (await request(suffix, { headers: { cookie } })).json();
  }

  it('starts fresh, saves partial progress, and restores the acknowledged snapshot', async () => {
    const { attempt, cookie } = await create();
    expect(attempt).toMatchObject({
      courseId: 'safe-data-import', courseVersion: '1.0', revision: 0,
      progress: { location: 'intro', visited: ['intro'], answers: {} },
      status: 'in_progress', score: null, completedAt: null,
    });
    expect(attempt.id).toMatch(/^TRN-[a-f0-9-]{36}$/);
    expect(Date.parse(attempt.expiresAt) - Date.parse(attempt.createdAt)).toBe(86_400_000);
    const partial: TrainingProgress = { location: 'review', visited: ['intro', 'review'], answers: { q1: 'b' } };
    now += 60_000;
    const saved = await post('/' + attempt.id + '/commit', command('save-review', 0, partial), cookie);
    expect(saved.status).toBe(200);
    const snapshot = await saved.json() as { attempt: TrainingAttempt };
    expect(snapshot).toMatchObject({ attempt: { revision: 1, progress: partial, status: 'in_progress', score: null } });
    expect(await read('/' + attempt.id, cookie)).toEqual(snapshot);
    expect(await read('', cookie)).toEqual({ attempts: [snapshot.attempt] });
  });

  it('derives a private quiz review from submitted answers without changing saved attempts', async () => {
    const { attempt, cookie } = await create();
    const other = await create();
    const detail = '/' + attempt.id;
    const review = detail + '/review';
    const ownHeaders = { headers: { cookie } };
    expect((await request(review, ownHeaders)).status).toBe(404);

    const progress: TrainingProgress = {
      ...fullProgress,
      answers: { q1: 'b', q2: 'a', q3: 'c', q4: 'a', q5: 'c' },
    };
    const suspended = await post(detail + '/commit', command('save-all-answers', 0, progress), cookie);
    const pending = await suspended.json();
    expect(pending).toMatchObject({attempt: {status: 'in_progress', score: null, progress}});
    expect(pending).not.toHaveProperty('review');
    expect(pending).not.toHaveProperty('attempt.review');
    expect((await request(review, ownHeaders)).status).toBe(404);
    const finished = await post(detail + '/commit', command('finish-review', 1, progress, true), cookie);
    expect(finished.status).toBe(200);
    const snapshot = await finished.json();
    expect(snapshot).toMatchObject({ attempt: { status: 'failed', score: 40 } });

    const response = await request(review, ownHeaders);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('x-robots-tag')).toBe('noindex');
    expect(await response.json()).toEqual({ answers: [
      { question: 'q1', selected: 'b', expected: 'b' },
      { question: 'q2', selected: 'a', expected: 'c' },
      { question: 'q3', selected: 'c', expected: 'a' },
      { question: 'q4', selected: 'a', expected: 'b' },
      { question: 'q5', selected: 'c', expected: 'c' },
    ] });
    expect(await read(detail, cookie)).toEqual(snapshot);
    expect((await request(review)).status).toBe(404);
    expect((await request(review, {headers: {cookie: other.cookie}})).status).toBe(404);
    const original = String(sqlite.prepare('SELECT report FROM demo_runs WHERE run_id=?').get(attempt.id)?.report);
    const stored = JSON.parse(original) as {attempt: TrainingAttempt; receipts: TrainingCommit[]};
    const unknownVersion = {...stored, attempt: {...stored.attempt, courseVersion: '0.9'}};
    sqlite.prepare('UPDATE demo_runs SET report=? WHERE run_id=?')
      .run(JSON.stringify(unknownVersion), attempt.id);
    expect((await request(review, ownHeaders)).status).toBe(404);
    sqlite.prepare('UPDATE demo_runs SET report=? WHERE run_id=?').run(original, attempt.id);
    now += 86_400_000;
    expect((await request(review, ownHeaders)).status).toBe(404);
  });

  it('grades both outcomes and exports owner-only data with a passed-only demo certificate', async () => {
    const { attempt: passed, cookie } = await create();
    const { attempt: failed } = await create(cookie);
    const route = (attempt: TrainingAttempt, resource: string) => '/' + attempt.id + '/' + resource;
    const fourCorrect = { ...fullProgress, answers: { ...fullProgress.answers, q5: 'a' as const } };
    const threeCorrect = { ...fourCorrect, answers: { ...fourCorrect.answers, q4: 'c' as const } };
    for (const [attempt, progress, score, status] of [
      [passed, fourCorrect, 80, 'passed'],
      [failed, threeCorrect, 60, 'failed'],
    ] as const) {
      const finish = await post(route(attempt, 'commit'), command('finish', 0, progress, true), cookie);
      expect(finish.status).toBe(200);
      expect(await finish.json()).toMatchObject({ attempt: { status, score, completedAt: new Date(now).toISOString() } });
      const report = await request(route(attempt, 'report.csv'), { headers: { cookie } });
      expect(report.status).toBe(200);
      expect(report.headers.get('cache-control')).toBe('no-store');
      expect(report.headers.get('content-type')).toContain('text/csv');
      expect(report.headers.get('content-disposition')).toContain('attachment;');
      const csv = await report.text();
      expect(csv).toContain(attempt.id);
      expect(csv).toContain(status);
      expect(csv).toContain(String(score));
    }
    const cert = await request(route(passed, 'certificate.html'), { headers: { cookie } });
    expect(cert.status).toBe(200);
    expect(cert.headers.get('cache-control')).toBe('no-store');
    expect(cert.headers.get('content-type')).toContain('text/html');
    const html = await cert.text();
    expect(html).toContain('DEMO');
    expect(html).toContain('Anonymous learner');
    expect(html).toContain(passed.id);
    expect(html).not.toContain('<script');
    expect((await request(route(failed, 'certificate.html'), { headers: { cookie } })).status).toBe(404);
  });

  it('acknowledges identical delivery once, then preserves an immutable result', async () => {
    const { attempt, cookie } = await create();
    const target = '/' + attempt.id + '/commit';
    const finish = command('finish-retry', 0, fullProgress, true);
    const responses = await Promise.all([post(target, finish, cookie), post(target, finish, cookie)]);
    expect(responses.map(res => res.status)).toEqual([200, 200]);
    const [first, retry] = await Promise.all(responses.map(res => res.json()));
    expect(retry).toEqual(first);
    expect(first).toMatchObject({ attempt: { revision: 1, history: [{ event: 'started' }, { event: 'completed' }] } });
    const reused = await post(target, { ...finish, finish: false }, cookie);
    expect(reused.status).toBe(409);
    expect(await reused.json()).toMatchObject({ error: { code: 'operation_conflict' } });
    const immutable = await post(target, command('another-operation', 1), cookie);
    expect(immutable.status).toBe(409);
    expect(await immutable.json()).toMatchObject({ error: { code: 'attempt_finished' } });
    expect(await read('/' + attempt.id, cookie)).toEqual(first);
  });

  it('commits exactly one of two competing revisions and rejects stale writes', async () => {
    const { attempt, cookie } = await create();
    const target = '/' + attempt.id + '/commit';
    const commands = [
      command('one'),
      command('two', 0, { location: 'review', visited: ['intro', 'review'], answers: { q2: 'c' } }),
    ];
    const responses = await Promise.all(commands.map(payload => post(target, payload, cookie)));
    expect(responses.map(res => res.status).sort()).toEqual([200, 409]);
    const winner = responses.findIndex(res => res.ok);
    expect(await responses[1 - winner].json()).toMatchObject({ error: { code: 'revision_conflict' } });
    const acknowledged = await responses[winner].json();
    expect(acknowledged).toMatchObject({ attempt: { revision: 1, progress: commands[winner].progress } });
    expect((await post(target, command('stale'), cookie)).status).toBe(409);
    expect(await read('/' + attempt.id, cookie)).toEqual(acknowledged);
  });

  it('surfaces a storage failure without advancing progress, then accepts the same retry', async () => {
    const { attempt, cookie } = await create();
    const id = '/' + attempt.id;
    const finish = command('recover', 0, fullProgress, true);
    sqlite.exec(`
      CREATE TRIGGER reject_training_write BEFORE UPDATE ON demo_runs
      WHEN OLD.lab='training'
      BEGIN SELECT RAISE(ABORT, 'test write failure'); END
    `);
    const unavailable = await post(id + '/commit', finish, cookie);
    expect(unavailable.status).toBe(503);
    expect(await unavailable.json()).toEqual({ error: 'lab_backend_unavailable' });
    expect(await read(id, cookie)).toEqual({ attempt });
    sqlite.exec('DROP TRIGGER reject_training_write');
    const retry = await post(id + '/commit', finish, cookie);
    expect(retry.status).toBe(200);
    expect(await retry.json()).toMatchObject({ attempt: { status: 'passed', revision: 1, score: 100 } });
  });

  it('isolates attempts, exports and mutations across cookies and ignores forged internal headers', async () => {
    const { attempt, cookie } = await create();
    const foreign = await create();
    const id = '/' + attempt.id;
    expect((await post(id + '/commit', command('finish', 0, fullProgress, true), cookie)).status).toBe(200);
    const forged = { 'x-lab-session': cookie.split('=')[1] };
    for (const headers of [{}, forged, { ...forged, cookie: foreign.cookie }]) {
      for (const suffix of ['', '/report.csv', '/certificate.html']) {
        const res = await request(id + suffix, { headers: headers as HeadersInit });
        expect(res.status).toBe(404);
        expect(res.headers.get('set-cookie')).toBeNull();
        expect(await res.text()).not.toContain(attempt.id);
      }
    }
    expect((await post(id + '/commit', command('unowned', 1), foreign.cookie, forged)).status).toBe(404);
    expect((await post(id + '/commit', command('unowned', 1), undefined, forged)).status).toBe(404);
    expect(await (await request()).json()).toEqual({ attempts: [] });
    expect(await read('', foreign.cookie)).toMatchObject({ attempts: [{ id: foreign.attempt.id }] });
    sqlite.prepare('UPDATE demo_runs SET lab=? WHERE run_id=?').run('data-quality', attempt.id);
    expect((await request(id, { headers: { cookie } })).status).toBe(404);
    expect((await post(id + '/commit', command('wrong-lab', 1), cookie)).status).toBe(404);
  });

  it('never extends expiration on commit and uses the existing cleanup', async () => {
    const { attempt, cookie } = await create();
    const id = '/' + attempt.id;
    now += 86_399_000;
    const saved = await post(id + '/commit', command('late'), cookie);
    expect(saved.status).toBe(200);
    expect(await saved.json()).toMatchObject({ attempt: { createdAt: attempt.createdAt, expiresAt: attempt.expiresAt } });
    expect(sqlite.prepare('SELECT created_at FROM demo_runs').get()?.created_at).toBe(startTime / 1000);
    now += 1000;
    for (const suffix of ['', '/report.csv', '/certificate.html']) {
      expect((await request(id + suffix, { headers: { cookie } })).status).toBe(404);
    }
    expect(await read('', cookie)).toEqual({ attempts: [] });
    expect((await post(id + '/commit', command('expired', 1), cookie)).status).toBe(404);
    await cleanupTrainingStorage(db, now / 1000);
    expect(sqlite.prepare('SELECT count(*) AS count FROM demo_runs').get()?.count).toBe(0);
  });

  it('requires exact Origin, bounded JSON and allowlisted progress before any write', async () => {
    const raw = (body: string, headers: HeadersInit) => request('', { method: 'POST', headers, body });
    expect((await raw('{}', { 'content-type': 'application/json' })).status).toBe(403);
    expect((await raw('{}', { 'content-type': 'application/json', origin: 'https://elsewhere.invalid' })).status).toBe(403);
    expect((await raw('{}', { 'content-type': 'text/plain', origin })).status).toBe(415);
    expect((await raw('{', { 'content-type': 'application/json', origin })).status).toBe(400);
    expect((await raw(' '.repeat(4097), { 'content-type': 'application/json', origin })).status).toBe(413);
    expect((await post('', { courseId: 'other' })).status).toBe(422);
    expect(sqlite.prepare('SELECT count(*) AS count FROM demo_runs').get()?.count).toBe(0);
    const { attempt, cookie } = await create();
    const target = '/' + attempt.id + '/commit';
    const base = command('invalid');
    const invalid = [
      { ...base, status: 'passed' },
      { ...base, score: 100 },
      { ...base, courseVersion: '2.0' },
      { ...base, expectedRevision: -1 },
      { ...base, operationId: '<script>' },
      { ...base, operationId: 'x'.repeat(65) },
      { ...base, progress: { ...fullProgress, learner: '<script>' } },
      { ...base, progress: { ...fullProgress, visited: ['quiz', 'quiz'] } },
      { ...base, progress: { ...fullProgress, visited: ['intro', 'review'] } },
      { ...base, progress: { ...fullProgress, answers: { q1: 'constructor' } } },
      { ...base, progress: { ...fullProgress, answers: { q6: 'a' } } },
      { ...base, progress: { ...fullProgress, answers: { q1: 'a' } }, finish: true },
      { ...base, progress: { ...fullProgress, location: 'intro' }, finish: true },
      { ...base, progress: { ...fullProgress, visited: ['intro', 'quiz'] }, finish: true },
      { ...base, progress: { ...fullProgress, visited: ['quiz'] } },
    ];
    for (const body of invalid) {
      expect((await post(target, body, cookie)).status, JSON.stringify(body)).toBe(422);
    }
    expect(await read('/' + attempt.id, cookie)).toEqual({ attempt });
  });

  it('bounds displayed history and private receipts while stale evicted deliveries cannot write', async () => {
    const { attempt, cookie } = await create();
    const id = '/' + attempt.id;
    for (let revision = 0; revision < 32; revision++) {
      const response = await post(id + '/commit', command('history-' + revision, revision), cookie);
      expect(response.status).toBe(200);
    }
    const saved = await read(id, cookie) as { attempt: TrainingAttempt & { receipts?: unknown } };
    expect(saved.attempt.history).toHaveLength(30);
    expect(saved.attempt.history.at(-1)).toMatchObject({ revision: 32, event: 'saved' });
    expect(saved.attempt.receipts).toBeUndefined();
    expect((await post(id + '/commit', command('history-0'), cookie)).status).toBe(409);
    expect((await post(id + '/commit', command('history-2', 2), cookie)).status).toBe(200);
    expect(await read(id, cookie)).toEqual(saved);
  });

  it('lists only the latest 30 unexpired attempts for the browser', async () => {
    const first = await create();
    let newest = first.attempt.id;
    for (let index = 0; index < 30; index++) newest = (await create(first.cookie)).attempt.id;
    const { attempts } = await read('', first.cookie) as { attempts: TrainingAttempt[] };
    expect(attempts).toHaveLength(30);
    expect(attempts[0].id).toBe(newest);
    expect(attempts.map((item: TrainingAttempt) => item.id)).not.toContain(first.attempt.id);
  });

  it('exports only the latest 30 own unexpired attempts with server-confirmed results', async () => {
    const header = 'course_id,course_version,status,score,created_at_utc,completed_at_utc';
    const { cookie } = await create();
    now += 86_400_000;
    const { attempt: outsideLimit } = await create(cookie);
    now += 1000;
    for (let index = 0; index < 27; index++) await create(cookie);
    const passed = (await create(cookie)).attempt;
    expect((await post('/' + passed.id + '/commit', command('passed', 0, fullProgress, true), cookie)).status).toBe(200);
    const failed = (await create(cookie)).attempt;
    const wrongAnswers = { ...fullProgress, answers: { q1: 'a', q2: 'a', q3: 'c', q4: 'a', q5: 'a' } } as const;
    expect((await post('/' + failed.id + '/commit', command('failed', 0, wrongAnswers, true), cookie)).status).toBe(200);
    now += 1000;
    const pending = (await create(cookie)).attempt;
    const foreign = await create();
    const suffix = '/history.csv';
    const readOwn = () => request(suffix, { headers: { cookie, 'x-lab-session': foreign.cookie.split('=')[1] } });

    const response = await readOwn();
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('content-type')).toBe('text/csv; charset=utf-8');
    expect(response.headers.get('content-disposition')).toBe('attachment; filename="training-attempt-history.csv"');
    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-robots-tag')).toBe('noindex');
    const csv = await response.text();
    const lines = csv.trimEnd().split('\r\n');
    expect(lines).toHaveLength(31);
    expect(lines.slice(0, 4)).toEqual([
      header,
      'safe-data-import,1.0,in_progress,,' + pending.createdAt + ',',
      'safe-data-import,1.0,failed,0,' + failed.createdAt + ',' + failed.createdAt,
      'safe-data-import,1.0,passed,100,' + passed.createdAt + ',' + passed.createdAt,
    ]);
    expect(csv).not.toContain(outsideLimit.createdAt);
    expect(csv).not.toMatch(/TRN-|session|receipts|answers|q1/);
    expect(await (await readOwn()).text()).toBe(csv);

    // Neither a forged internal header nor an attempt ID selects someone else's history.
    const anonymous = await request(suffix + '?attempt=' + passed.id,
      { headers: { 'x-lab-session': cookie.split('=')[1] } });
    expect(anonymous.headers.get('set-cookie')).toBeNull();
    expect(anonymous.headers.get('cache-control')).toBe('no-store');
    expect(await anonymous.text()).toBe(header + '\r\n');
    const other = await request(suffix + '?attempt=' + passed.id, { headers: { cookie: foreign.cookie } });
    expect(await other.text()).toBe(header + '\r\nsafe-data-import,1.0,in_progress,,' + foreign.attempt.createdAt + ',\r\n');
    expect((await request(suffix, { method: 'PUT', headers: { cookie } })).status).toBe(405);
    expect((await request(suffix, { headers: { cookie, origin: 'https://other.example' } })).status).toBe(403);

    now += 86_399_000;
    expect(await (await readOwn()).text()).toBe(header + '\r\nsafe-data-import,1.0,in_progress,,' + pending.createdAt + ',\r\n');
    now += 1000;
    expect(await (await readOwn()).text()).toBe(header + '\r\n');
  });

  it('neutralizes spreadsheet formulas in unexpectedly stored history fields', async () => {
    const { attempt, cookie } = await create();
    const original = sqlite.prepare('SELECT report FROM demo_runs WHERE run_id=?').get(attempt.id);
    const stored = JSON.parse(String(original?.report));
    stored.attempt.courseVersion = ' \t=1+1';
    stored.attempt.completedAt = '+1,"2"';
    sqlite.prepare('UPDATE demo_runs SET report=? WHERE run_id=?').run(JSON.stringify(stored), attempt.id);

    const response = await request('/history.csv', { headers: { cookie } });
    expect(response.status).toBe(200);
    expect(await response.text()).toContain(`safe-data-import,' \t=1+1,in_progress,,${attempt.createdAt},"'+1,""2"""\r\n`);
  });

  it('serves the course document and its canonical directory as noindex assets', async () => {
    const fetch = vi.fn(async () => new Response('SCO document', { headers: { 'content-type': 'text/html' } }));
    const env = { ASSETS: { fetch } } as unknown as Env;
    for (const urlPath of ['/samples/training-course/index.html', '/samples/training-course/']) {
      const request = new Request(origin + urlPath + '?lang=en');
      const response = await worker.fetch(request, env);
      expect(response.status).toBe(200);
      expect(await response.text()).toBe('SCO document');
      expect(response.headers.get('x-robots-tag')).toContain('noindex');
      expect(response.headers.get('x-frame-options')).toBe('DENY');
      expect(response.headers.get('cross-origin-opener-policy')).toBe('same-origin');
      expect(fetch).toHaveBeenLastCalledWith(request);
    }
  });
});
