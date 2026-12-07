/**
 * The full `en` locale. Server-only: it includes email and metadata copy, so
 * client components import individual sections instead of this barrel.
 */
import { auth } from "./auth";
import { common } from "./common";
import { create } from "./create";
import * as email from "./email";
import { event } from "./event";
import { expense } from "./expense";
import { landing } from "./landing";
import { meta } from "./meta";
import { payment } from "./payment";
import { people } from "./people";
import { tabs } from "./tabs";

export const en = {
  common,
  meta,
  landing,
  auth,
  create,
  tabs,
  event,
  expense,
  payment,
  people,
  email: { signInEmail: email.signInEmail, invitationEmail: email.invitationEmail },
};

export type Content = typeof en;
