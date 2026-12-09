import nodemailer from "nodemailer";

// Where the website lives. Used to build the links inside emails.
export function appUrl() {
  return (process.env.APP_URL || "http://localhost:5173").replace(/\/$/, "");
}

let transporter = null;

function getTransporter() {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) return null; // email is not set up
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transporter = nodemailer.createTransport({
      host: SMTP_HOST,
      port,
      secure: port === 465,
      auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
  }
  return transporter;
}

export async function sendMail({ to, subject, text }) {
  const mail = getTransporter();

  if (!mail) {
    // On your own computer: show the email in the terminal instead of sending it.
    // Never do this on the live site, because the link would end up in the logs.
    if (process.env.NODE_ENV !== "production") {
      console.log(`\n--- Email (not sent, email is not set up) ---\nTo: ${to}\nSubject: ${subject}\n\n${text}\n---------------------------------------------\n`);
    } else {
      console.warn("Email is not set up (SMTP_* variables are missing), so no email was sent.");
    }
    return;
  }

  await mail.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject,
    text,
  });
}