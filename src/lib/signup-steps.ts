import type { SignUpError } from "./auth-actions";

/** The signup form's steps are username and display name, picture, then payment handle. */
export const LAST_SIGN_UP_STEP = 3;

/** The step holding the field a signup was rejected for. */
export function stepOfError(error: SignUpError): number {
  switch (error) {
    case "username":
    case "name":
      return 1;
    case "picture":
      return 2;
    default:
      return LAST_SIGN_UP_STEP;
  }
}
