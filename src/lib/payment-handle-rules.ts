/**
 * Payment-handle rules: the services a person can be paid through and what
 * each one's handle looks like. Pure and client-safe; labels and messages
 * live in content.
 */
// Relative, because drizzle-kit loads this file through the schema.
import { isValidEmail } from "./account-rules";

/** In display order. */
export const PAYMENT_SERVICES = ["interac", "paypal", "venmo", "other"] as const;
export type PaymentService = (typeof PAYMENT_SERVICES)[number];

export const SERVICE_NAME_MAX_LENGTH = 30;
export const OTHER_HANDLE_MAX_LENGTH = 100;
/** The longest address that can receive mail (RFC 5321). */
export const EMAIL_MAX_LENGTH = 254;

export interface PaymentHandle {
  service: PaymentService;
  /** The service's name when `service` is `other`, else null. */
  label: string | null;
  handle: string;
}

/** Error codes the account page maps to copy (`/account?error=<code>`). */
export type PaymentHandleError =
  | "payment_service_invalid"
  | "payment_interac_invalid"
  | "payment_paypal_invalid"
  | "payment_venmo_invalid"
  | "payment_other_invalid"
  | "payment_card_number";

export type PaymentHandleResult =
  | { ok: true; value: PaymentHandle }
  | { ok: false; error: PaymentHandleError };

export function isPaymentService(value: string): value is PaymentService {
  return (PAYMENT_SERVICES as readonly string[]).includes(value);
}

const PHONE_PATTERN = /^\(?\+?[\d ().-]+$/;
const PAYPAL_ME_PATTERN = /^[a-z0-9]{1,20}$/i;
const VENMO_USERNAME_PATTERN = /^@?[a-z0-9_-]{5,30}$/i;

/** 10 to 15 digits, however they are punctuated. */
function isPhone(value: string): boolean {
  const digits = value.replace(/\D/g, "").length;
  return PHONE_PATTERN.test(value) && digits >= 10 && digits <= 15;
}

function isEmail(value: string): boolean {
  return value.length <= EMAIL_MAX_LENGTH && isValidEmail(value);
}

const HANDLE_FORMATS: Record<PaymentService, (handle: string) => boolean> = {
  interac: (handle) => isEmail(handle) || isPhone(handle),
  paypal: (handle) => isEmail(handle) || isPhone(handle) || PAYPAL_ME_PATTERN.test(handle),
  venmo: (handle) => isPhone(handle) || VENMO_USERNAME_PATTERN.test(handle),
  other: (handle) => handle.length >= 1 && handle.length <= OTHER_HANDLE_MAX_LENGTH,
};

/** Trim and check a submitted handle. `label` is read only for `other`. */
export function parsePaymentHandle(input: {
  service: string;
  label: string;
  handle: string;
}): PaymentHandleResult {
  const { service } = input;
  if (!isPaymentService(service)) return { ok: false, error: "payment_service_invalid" };

  const handle = input.handle.trim();
  if (!HANDLE_FORMATS[service](handle)) return { ok: false, error: `payment_${service}_invalid` };
  if (service !== "other") return { ok: true, value: { service, label: null, handle } };

  const label = input.label.trim();
  if (label.length < 1 || label.length > SERVICE_NAME_MAX_LENGTH) {
    return { ok: false, error: "payment_other_invalid" };
  }
  if (containsCardNumber(label) || containsCardNumber(handle)) {
    return { ok: false, error: "payment_card_number" };
  }
  return { ok: true, value: { service, label, handle } };
}

/**
 * True when `text` holds 13 to 19 digits, ignoring spaces and hyphens, that
 * pass the Luhn check. Digits next to a card number, such as its security
 * code, don't hide it as long as something separates them.
 */
export function containsCardNumber(text: string): boolean {
  for (const [run] of text.matchAll(/\d+(?:[\s\p{Pd}]+\d+)*/gu)) {
    const chunks = run.split(/\D+/);
    for (let start = 0; start < chunks.length; start++) {
      let digits = "";
      for (const chunk of chunks.slice(start)) {
        digits += chunk;
        if (digits.length > 19) break;
        if (digits.length >= 13 && passesLuhn(digits)) return true;
      }
    }
  }
  return false;
}

function passesLuhn(digits: string): boolean {
  const sum = [...digits].reverse().reduce((total, digit, index) => {
    const value = Number(digit) * (index % 2 === 1 ? 2 : 1);
    return total + (value > 9 ? value - 9 : value);
  }, 0);
  return sum % 10 === 0;
}
