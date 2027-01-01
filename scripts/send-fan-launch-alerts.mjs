import assert from 'node:assert/strict';
import path from 'node:path';
import Database from 'better-sqlite3';
import nodemailer from 'nodemailer';

const send = process.argv.includes('--send');
const dataDir = process.env.PLANETHIKE_DATA_DIR?.trim() || path.resolve(process.cwd(), 'data');
const dbPath = path.join(dataDir, 'planethike.sqlite');
const smtpUser = process.env.SMTP_USER || process.env.TITAN_SMTP_USER;
const smtpPassword = process.env.SMTP_PASSWORD || process.env.TITAN_SMTP_PASSWORD;
const smtpHost = process.env.SMTP_HOST || process.env.TITAN_SMTP_HOST || 'mail.planethike.org';
const smtpPort = Number(process.env.SMTP_PORT || 465);
const smtpSecure = process.env.SMTP_SECURE ? !['0', 'false', 'no', 'off'].includes(String(process.env.SMTP_SECURE).toLowerCase()) : true;
const mailFrom = process.env.MAIL_FROM || 'PlanetHike <noreply@planethike.org>';
const orderUrl = process.env.FAN_ORDER_URL;
const approved = process.env.FAN_LAUNCH_APPROVED === 'YES';

assert.ok(dbPath, 'PLANETHIKE_DATA_DIR SQLite database required');
if (send) {
  assert.ok(approved, 'Explicit FAN_LAUNCH_APPROVED=YES required');
  assert.ok(smtpUser && smtpPassword, 'SMTP mailbox credentials required');
  assert.ok(orderUrl?.startsWith('https://planethike.org/'), 'Only PlanetHike ordering URL allowed');
  const shop = await fetch('https://planethike.org/shop', {cache:'no-store'});
  assert.equal(shop.status, 200, 'Live shop must be available');
  const html = await shop.text();
  assert.ok(!html.includes('Orders are not yet open') && !html.includes('Sales are not open'), 'Cannot announce before launch');
  assert.ok(html.includes('Ordering is open'), 'Positive ordering-open page confirmation required');
}

const db = new Database(dbPath, { fileMustExist: true });
const columns = db.prepare(`PRAGMA table_info(preregistrations)`).all().map((row) => row.name);
assert.ok(columns.includes('email_verified_at'), 'email_verified_at column required');
const pending = db.prepare(`
  SELECT id, first_name, email FROM preregistrations
  WHERE merchandise_interest = 1 AND fan_launch_notified_at IS NULL AND email_verified_at IS NOT NULL
  ORDER BY id ASC LIMIT 100
`).all();

let accepted=0, failed=0;
if (!send) {
  console.log(JSON.stringify({mode:'DRY_RUN',pendingConsidered:pending.length,accepted,failed}));
  process.exit(0);
}

for (const row of pending){
  const safeName=String(row.first_name).replace(/[\r\n\x00-\x1f]/g,' ').trim();
  try {
    const smtp = nodemailer.createTransport({
      host:smtpHost,port:smtpPort,secure:smtpSecure,
      auth:{user:smtpUser,pass:smtpPassword},
      connectionTimeout:8000,greetingTimeout:8000,socketTimeout:12000
    });
    await smtp.sendMail({
      from:mailFrom,
      to:row.email,
      subject:'Chaos Fan Edition 001 ordering is open',
      text:`Hi ${safeName},\n\nYou asked for a one-time alert when Chaos Fan Edition 001 ordering opened. Ordering is now open: ${orderUrl}\n\nThe Chaos Walk remains free, with no purchase required.\n\nPlanetHike\n`
    });
    const marked = db.prepare(`
      UPDATE preregistrations SET fan_launch_notified_at = ? WHERE id = ? AND fan_launch_notified_at IS NULL
    `).run(new Date().toISOString(), row.id);
    if (!marked.changes) throw new Error('SQLite acknowledgement failed');
    accepted++;
  } catch (error) {
    failed++;
    console.error('Fan launch alert failed for registration id',row.id,String(error));
  }
}
console.log(JSON.stringify({mode:'SEND',pendingConsidered:pending.length,accepted,failed}));
if(failed) process.exitCode=1;
