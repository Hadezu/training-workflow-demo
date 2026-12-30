import { TRAINING_HISTORY_FILENAME, TRAINING_HISTORY_PATH } from '../../src/training-contract';
import {
  applyCommit, isEmptyObject, isReplay, parseCommit, readQuizReview, revisionConflict, TrainingError,
} from './attempt';
import { attemptCsv, attemptHistoryCsv, demoCertificate } from './exports';
import { TrainingRepository } from './storage';

const attemptsPath = '/lab-api/training/attempts';
const attemptPathPattern = /^\/lab-api\/training\/attempts\/(TRN-[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})(?:\/(commit|review|report\.csv|certificate\.html))?$/;
const bodyLimit = 4096;

const privateHeaders = { 'cache-control': 'no-store', 'x-robots-tag': 'noindex' };
const json = (body: unknown, status = 200, headers?: Record<string, string>) =>
  Response.json(body, { status, headers: { ...privateHeaders, ...headers } });
const csv = (body: string, filename: string) => new Response(body, {
  headers: {
    ...privateHeaders,
    'content-type': 'text/csv; charset=utf-8',
    'content-disposition': `attachment; filename="${filename}"`,
    'x-content-type-options': 'nosniff',
  },
});
const missing = () => new TrainingError(404, 'not_found', 'No attempt was found.');
const methodNotAllowed = (allow: string) =>
  json({ error: { code: 'method_not_allowed', message: 'This method is unavailable for the requested resource.' } }, 405, { allow });

async function postJson(request: Request, origin: string): Promise<unknown> {
  if (request.headers.get('origin') !== origin) {
    throw new TrainingError(403, 'invalid_origin', 'Send the request from the site that launched the course.');
  }
  const mime = request.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if (mime !== 'application/json') {
    throw new TrainingError(415, 'unsupported_media_type', 'Send the request as application/json.');
  }

  const reader = request.body?.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let bytes = 0;
  let body = '';
  try {
    if (reader) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        bytes += value.byteLength;
        if (bytes > bodyLimit) {
          await reader.cancel();
          throw new TrainingError(413, 'payload_too_large', 'Training requests are limited to 4096 bytes.');
        }
        body += decoder.decode(value, { stream: true });
      }
    }
    return JSON.parse(body + decoder.decode());
  } catch (error) {
    if (error instanceof TrainingError) throw error;
    throw new TrainingError(400, 'invalid_json', 'Send valid UTF-8 JSON.');
  } finally {
    reader?.releaseLock();
  }
}

// Only call with a Request passed through labGateway, which replaces the session header.
export async function trainingApi(request: Request, db: D1Database): Promise<Response> {
  const url = new URL(request.url);
  const session = request.headers.get('x-lab-session');
  if (!session) return json({ error: { code: 'not_found', message: 'No attempt was found.' } }, 404);
  const repo = new TrainingRepository(db, session);

  try {
    if (url.pathname === TRAINING_HISTORY_PATH) {
      if (request.method !== 'GET') return methodNotAllowed('GET');
      return csv(attemptHistoryCsv(await repo.list()), TRAINING_HISTORY_FILENAME);
    }

    if (url.pathname === attemptsPath) {
      if (request.method === 'GET') return json({ attempts: await repo.list() });
      if (request.method !== 'POST') return methodNotAllowed('GET, POST');
      if (!isEmptyObject(await postJson(request, url.origin))) {
        throw new TrainingError(422, 'invalid_attempt', 'Send an empty JSON object to start the fixed course.');
      }
      const attempt = await repo.create();
      return json({ attempt }, 201, { location: `${attemptsPath}/${attempt.id}` });
    }

    const match = attemptPathPattern.exec(url.pathname);
    if (!match) throw missing();
    const [, id, resource] = match;
    if (resource === 'commit' && request.method !== 'POST') return methodNotAllowed('POST');
    if (resource !== 'commit' && request.method !== 'GET') return methodNotAllowed('GET');

    // Validate browser mutation headers before looking up the attempt.
    const command = resource === 'commit' ? parseCommit(await postJson(request, url.origin)) : null;
    const row = await repo.get(id);
    if (!row) throw missing();
    const { attempt } = row.stored;

    if (command) {
      if (isReplay(row.stored, command)) return json({ attempt });
      const next = applyCommit(row.stored, command, new Date(Date.now()).toISOString());
      if (await repo.replace(row, next)) return json({ attempt: next.attempt });
      const latest = await repo.get(id);
      if (!latest) throw missing();
      if (isReplay(latest.stored, command)) return json({ attempt: latest.stored.attempt });
      throw revisionConflict();
    }

    if (resource === 'report.csv') {
      return csv(attemptCsv(attempt), `${attempt.id}-report.csv`);
    }
    if (resource === 'certificate.html') {
      if (attempt.status !== 'passed') throw missing();
      return new Response(demoCertificate(attempt), {
        headers: { ...privateHeaders, 'content-type': 'text/html; charset=utf-8' },
      });
    }
    if (resource === 'review') {
      const review = readQuizReview(attempt);
      if (!review) throw missing();
      return json(review);
    }
    return json({ attempt });
  } catch (error) {
    if (!(error instanceof TrainingError)) throw error;
    return json({ error: { code: error.code, message: error.message } }, error.status);
  }
}
