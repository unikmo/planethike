import { escapeHtml, sanitizeMailField, sendMailInBackground } from './mail';

export type AdminAlertInput = {
  eventType: string;
  userName: string;
  userEmail: string;
  submittedAt?: Date;
  details: Array<{ label: string; value: string }>;
  actionTaken: string;
  subject?: string;
};

export function formatAdminAlertSubject(eventType: string, userName: string, userEmail: string) {
  return `[PlanetHike] New ${sanitizeMailField(eventType, 80)}: ${sanitizeMailField(userName, 120)} (${sanitizeMailField(userEmail, 254)})`;
}

export function labeledTimestamp(date = new Date()) {
  const tallinn = new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Tallinn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(date);
  return `${tallinn} Europe/Tallinn`;
}

export function buildAdminAlert(input: AdminAlertInput) {
  const eventType = sanitizeMailField(input.eventType, 80);
  const userName = sanitizeMailField(input.userName, 120) || 'Unknown';
  const userEmail = sanitizeMailField(input.userEmail, 254) || 'unspecified';
  const timestamp = labeledTimestamp(input.submittedAt ?? new Date());
  const actionTaken = sanitizeMailField(input.actionTaken, 240);
  const details = input.details
    .map((item) => ({
      label: sanitizeMailField(item.label, 80),
      value: sanitizeMailField(item.value, 1800),
    }))
    .filter((item) => item.label && item.value);

  const subject = input.subject
    ? sanitizeMailField(input.subject, 180)
    : formatAdminAlertSubject(eventType, userName, userEmail);
  const textLines = [
    `Time: ${timestamp}`,
    `Name: ${userName}`,
    `Email: ${userEmail}`,
    ...details.map((item) => `${item.label}: ${item.value}`),
    `Action: ${actionTaken}`,
  ];
  const html = [
    `<p>Time: ${escapeHtml(timestamp)}</p>`,
    `<p>Name: ${escapeHtml(userName)}</p>`,
    `<p>Email: ${escapeHtml(userEmail)}</p>`,
    ...details.map((item) => `<p>${escapeHtml(item.label)}: ${escapeHtml(item.value)}</p>`),
    `<p>Action: ${escapeHtml(actionTaken)}</p>`,
  ].join('');

  return { subject, text: textLines.join('\n'), html, to: process.env.ADMIN_NOTIFY_EMAIL?.trim() || '' };
}

export function queueAdminAlert(input: AdminAlertInput, kind = 'admin_alert') {
  const alert = buildAdminAlert(input);
  if (!alert.to) {
    console.error(JSON.stringify({ event: 'admin_notify_email_missing', eventType: sanitizeMailField(input.eventType, 80) }));
    return;
  }
  sendMailInBackground({
    to: alert.to,
    subject: alert.subject,
    text: alert.text,
    html: alert.html,
  }, kind);
}
