// The standalone reference uses only expiry and cleanup from Work's report store.
export const RETENTION_SECONDS = 86400;

export async function cleanupTrainingStorage(db: D1Database, now = Math.floor(Date.now() / 1000)) {
  await db.prepare('DELETE FROM demo_runs WHERE created_at<=?').bind(now - RETENTION_SECONDS).run();
}
