import { describe, expect, it } from "vitest";
import type { SignUpError } from "@/lib/auth-actions";
import { stepOfError } from "@/lib/signup-steps";

// A record, so a new error doesn't type-check until its step is listed here.
const STEPS: Record<SignUpError, number> = {
  username: 1,
  name: 1,
  picture: 2,
  payment_service_invalid: 3,
  payment_interac_invalid: 3,
  payment_paypal_invalid: 3,
  payment_venmo_invalid: 3,
  payment_other_invalid: 3,
  payment_card_number: 3,
};

describe("stepOfError", () => {
  it.each(Object.entries(STEPS))("opens %s at step %i", (error, step) => {
    expect(stepOfError(error as SignUpError)).toBe(step);
  });
});
