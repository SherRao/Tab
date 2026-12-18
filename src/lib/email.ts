import { Resend } from "resend";

export interface EmailMessage {
  to: string;
  subject: string;
  /** Plain-text version, for clients that don't show HTML. */
  text: string;
  html: string;
}

const resend = process.env.RESEND_API_KEY ? new Resend(process.env.RESEND_API_KEY) : null;

// Resend's shared onboarding@resend.dev sender only delivers to the Resend
// account owner's address. Production needs EMAIL_FROM on a verified domain.
const FROM = process.env.EMAIL_FROM ?? "Tab <onboarding@resend.dev>";

if (resend && !process.env.EMAIL_FROM && process.env.NODE_ENV === "production") {
  console.warn(
    "[email] EMAIL_FROM is not set; using onboarding@resend.dev, which only delivers to the Resend account owner",
  );
}

/** Sends an email. Returns false (and logs) if delivery was rejected. */
export async function sendEmail(message: EmailMessage): Promise<boolean> {
  if (!resend) {
    console.log(`[email:dev] to=${message.to} subject=${message.subject}\n${message.text}`);
    return true;
  }
  // The Resend SDK reports failures (unverified domain, sandbox recipient
  // restrictions, bad key) via the returned `error` rather than throwing.
  try {
    const { error } = await resend.emails.send({
      from: FROM,
      to: message.to,
      subject: message.subject,
      text: message.text,
      html: message.html,
    });
    if (error) {
      console.error(`[email] Resend send failed (from=${FROM}): ${error.name}: ${error.message}`);
      return false;
    }
    return true;
  } catch (err) {
    console.error(`[email] Resend send threw (from=${FROM})`, err);
    return false;
  }
}

/** Resend's limit on one batch call. */
export const EMAIL_BATCH_MAX = 100;

/**
 * Sends up to 100 emails in one call. The idempotency key makes a retried
 * batch a no-op on Resend's side (within its 24-hour window). Returns false
 * if the batch was rejected; the log names only the count and the key, never
 * an address.
 */
export async function sendEmailBatch(
  messages: EmailMessage[],
  { idempotencyKey }: { idempotencyKey: string },
): Promise<boolean> {
  if (messages.length === 0) return true;
  if (messages.length > EMAIL_BATCH_MAX) {
    throw new Error(`A batch holds at most ${EMAIL_BATCH_MAX} emails.`);
  }
  if (!resend) {
    for (const message of messages) {
      console.log(`[email:dev] to=${message.to} subject=${message.subject}\n${message.text}`);
    }
    return true;
  }
  try {
    const { error } = await resend.batch.send(
      messages.map((message) => ({
        from: FROM,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      })),
      { idempotencyKey },
    );
    if (error) {
      console.error(
        `[email] Resend batch failed (count=${messages.length} key=${idempotencyKey}): ${error.name}`,
      );
      return false;
    }
    return true;
  } catch {
    console.error(`[email] Resend batch threw (count=${messages.length} key=${idempotencyKey})`);
    return false;
  }
}
