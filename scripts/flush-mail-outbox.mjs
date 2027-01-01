import { closeDb } from '../lib/db.ts';
import { flushDueMailOutbox, getMailOutboxSummary } from '../lib/mail-outbox.ts';

const limit = Number(process.env.MAIL_OUTBOX_FLUSH_LIMIT || 50);

try {
  const result = await flushDueMailOutbox(Number.isFinite(limit) && limit > 0 ? limit : 50);
  const summary = getMailOutboxSummary();
  console.log(JSON.stringify({
    event: 'mail_outbox_flush',
    considered: result.considered,
    sent: result.sent,
    retryOrFailed: result.failed,
    pending: summary.pending,
    failed: summary.failed,
  }));
} catch (error) {
  const code = error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
    ? error.code
    : 'UNKNOWN';
  console.error(JSON.stringify({ event: 'mail_outbox_flush_failed', code }));
  process.exitCode = 1;
} finally {
  closeDb();
}
