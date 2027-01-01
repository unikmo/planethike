import { getDb, utcNow } from './db';
import {
  MAIL_IN_PROCESS_ATTEMPTS,
  classifyMailError,
  inProcessBackoffDelay,
  isTransientMailError,
  logMailEvent,
  mailErrorCode,
  sanitizeMailError,
  sendMailOnce,
  sleepMail,
  withMailSendQueue,
  type MailMessage,
} from './mail';

export const MAIL_OUTBOX_MAX_ATTEMPTS = 10;
export const MAIL_OUTBOX_TICK_MS = 20_000;
export const MAIL_OUTBOX_BACKOFF_MS = [120_000, 600_000, 1_800_000, 7_200_000] as const;

type OutboxRow = {
  id: number;
  kind: string;
  to: string;
  subject: string;
  text: string;
  html: string | null;
  reply_to: string | null;
  attempts: number;
  next_attempt_at: string;
  last_error: string | null;
  sent_at: string | null;
  created_at: string;
};

type WorkerState = {
  started: boolean;
  timer: ReturnType<typeof setInterval> | null;
  ticking: boolean;
};

const globalState = globalThis as typeof globalThis & { __planethikeMailOutboxWorker?: WorkerState };

function workerState(): WorkerState {
  if (!globalState.__planethikeMailOutboxWorker) {
    globalState.__planethikeMailOutboxWorker = { started: false, timer: null, ticking: false };
  }
  return globalState.__planethikeMailOutboxWorker;
}

function outboxBackoffAfterAttempt(attempt: number) {
  if (attempt >= MAIL_OUTBOX_MAX_ATTEMPTS) return null;
  const index = Math.max(0, attempt - MAIL_IN_PROCESS_ATTEMPTS);
  return MAIL_OUTBOX_BACKOFF_MS[Math.min(index, MAIL_OUTBOX_BACKOFF_MS.length - 1)];
}

function isoAfter(ms: number) {
  return new Date(Date.now() + ms).toISOString();
}

function rowMessage(row: OutboxRow): MailMessage {
  return {
    to: row.to,
    subject: row.subject,
    text: row.text,
    html: row.html ?? undefined,
    replyTo: row.reply_to ?? undefined,
  };
}

function readRow(id: number) {
  return getDb().prepare(`SELECT * FROM mail_outbox WHERE id = ?`).get(id) as OutboxRow;
}

export function enqueueMail(message: MailMessage, kind: string) {
  const stamp = utcNow();
  const result = getDb().prepare(`
    INSERT INTO mail_outbox (
      kind, "to", subject, text, html, reply_to, attempts, next_attempt_at, last_error, sent_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, NULL, NULL, ?)
  `).run(
    kind,
    message.to,
    message.subject,
    message.text,
    message.html ?? null,
    message.replyTo ?? null,
    stamp,
    stamp,
  );
  maybeStartMailOutboxWorker();
  return Number(result.lastInsertRowid);
}

function claimOutboxRow(id: number, options: { ignoreSchedule?: boolean } = {}) {
  const now = utcNow();
  const claimed = options.ignoreSchedule
    ? getDb().prepare(`
        UPDATE mail_outbox
        SET attempts = attempts + 1,
            next_attempt_at = ?
        WHERE id = ?
          AND sent_at IS NULL
          AND attempts < ?
      `).run(isoAfter(180_000), id, MAIL_OUTBOX_MAX_ATTEMPTS)
    : getDb().prepare(`
        UPDATE mail_outbox
        SET attempts = attempts + 1,
            next_attempt_at = ?
        WHERE id = ?
          AND sent_at IS NULL
          AND attempts < ?
          AND next_attempt_at <= ?
      `).run(isoAfter(180_000), id, MAIL_OUTBOX_MAX_ATTEMPTS, now);
  if (!claimed.changes) return null;
  return readRow(id);
}

function markSent(id: number) {
  getDb().prepare(`
    UPDATE mail_outbox
    SET sent_at = ?, last_error = NULL
    WHERE id = ?
  `).run(utcNow(), id);
}

function markAttemptFailed(row: OutboxRow, error: unknown, delayMs: number | null) {
  const lastError = sanitizeMailError(error);
  const nextAttempt = delayMs == null ? isoAfter(365 * 24 * 60 * 60 * 1000) : isoAfter(delayMs);
  const attempts = delayMs == null ? MAIL_OUTBOX_MAX_ATTEMPTS : row.attempts;
  getDb().prepare(`
    UPDATE mail_outbox
    SET last_error = ?, next_attempt_at = ?, attempts = ?
    WHERE id = ? AND sent_at IS NULL
  `).run(lastError, nextAttempt, attempts, row.id);
  return { lastError, exhausted: delayMs == null };
}

async function sendClaimedAttempt(row: OutboxRow) {
  try {
    await sendMailOnce(rowMessage(row), { attempt: row.attempts });
    markSent(row.id);
    logMailEvent('mail_send_ok', { kind: row.kind, attempt: row.attempts });
    return { ok: true as const, retryable: false, row };
  } catch (error) {
    return { ok: false as const, retryable: isTransientMailError(error), error, row };
  }
}

async function deliverClaimedRow(start: OutboxRow) {
  let row = start;
  while (true) {
    const result = await sendClaimedAttempt(row);
    if (result.ok) return true;

    const classified = classifyMailError(result.error);
    const canRetryInProcess = result.retryable && row.attempts < MAIL_IN_PROCESS_ATTEMPTS;
    if (canRetryInProcess) {
      const delay = inProcessBackoffDelay(row.attempts - 1);
      markAttemptFailed(row, result.error, 180_000);
      logMailEvent('mail_send_retry', {
        kind: row.kind,
        attempt: row.attempts,
        code: classified.code,
        delayMs: delay,
      });
      await sleepMail(delay);
      const next = claimOutboxRow(row.id, { ignoreSchedule: true });
      if (!next) return false;
      row = next;
      continue;
    }

    const delay = result.retryable ? outboxBackoffAfterAttempt(row.attempts) : null;
    const failed = markAttemptFailed(row, result.error, delay);
    logMailEvent(failed.exhausted ? 'mail_send_failed' : 'mail_send_retry', {
      kind: row.kind,
      attempt: row.attempts,
      code: classified.code,
    });
    return false;
  }
}

export async function attemptOutboxRow(id: number) {
  return withMailSendQueue(async () => {
    const claimed = claimOutboxRow(id);
    if (!claimed) return false;
    return deliverClaimedRow(claimed);
  });
}

export async function enqueueAndAttempt(message: MailMessage, kind: string) {
  const id = enqueueMail(message, kind);
  await attemptOutboxRow(id);
  return id;
}

export function listDueOutboxIds(limit = 25) {
  return (getDb().prepare(`
    SELECT id FROM mail_outbox
    WHERE sent_at IS NULL
      AND attempts < ?
      AND next_attempt_at <= ?
    ORDER BY next_attempt_at ASC, id ASC
    LIMIT ?
  `).all(MAIL_OUTBOX_MAX_ATTEMPTS, utcNow(), limit) as Array<{ id: number }>).map((row) => row.id);
}

export async function flushDueMailOutbox(limit = 25) {
  const ids = listDueOutboxIds(limit);
  let sent = 0;
  let failed = 0;
  for (const id of ids) {
    const ok = await attemptOutboxRow(id);
    if (ok) sent += 1;
    else failed += 1;
  }
  return { considered: ids.length, sent, failed };
}

export async function tickMailOutbox() {
  const state = workerState();
  if (state.ticking) return { considered: 0, sent: 0, failed: 0 };
  state.ticking = true;
  try {
    return await flushDueMailOutbox();
  } finally {
    state.ticking = false;
  }
}

function shouldAutoStartWorker() {
  if (process.env.NODE_TEST_CONTEXT) return false;
  if (process.env.MAIL_OUTBOX_WORKER === '0') return false;
  if (process.env.NEXT_PHASE === 'phase-production-build') return false;
  return true;
}

export function maybeStartMailOutboxWorker() {
  if (!shouldAutoStartWorker()) return false;
  return startMailOutboxWorker();
}

export function startMailOutboxWorker() {
  const state = workerState();
  if (state.started) return false;
  state.started = true;
  state.timer = setInterval(() => {
    void tickMailOutbox();
  }, MAIL_OUTBOX_TICK_MS);
  state.timer.unref?.();
  return true;
}

export function stopMailOutboxWorker() {
  const state = workerState();
  if (state.timer) clearInterval(state.timer);
  state.timer = null;
  state.started = false;
  state.ticking = false;
}

export function mailOutboxWorkerStarted() {
  return workerState().started;
}

export function getMailOutboxSummary() {
  const db = getDb();
  const pending = (db.prepare(`
    SELECT COUNT(*) AS count FROM mail_outbox
    WHERE sent_at IS NULL AND attempts < ?
  `).get(MAIL_OUTBOX_MAX_ATTEMPTS) as { count: number }).count;
  const failed = (db.prepare(`
    SELECT COUNT(*) AS count FROM mail_outbox
    WHERE sent_at IS NULL AND attempts >= ?
  `).get(MAIL_OUTBOX_MAX_ATTEMPTS) as { count: number }).count;
  const failures = db.prepare(`
    SELECT kind, last_error
    FROM mail_outbox
    WHERE sent_at IS NULL AND last_error IS NOT NULL
    ORDER BY created_at DESC, id DESC
    LIMIT 10
  `).all() as Array<{ kind: string; last_error: string | null }>;
  return {
    pending,
    failed,
    failures: failures.map((row) => ({
      kind: row.kind,
      code: mailErrorCode(row.last_error),
    })),
  };
}
