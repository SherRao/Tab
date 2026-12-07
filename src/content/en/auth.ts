/** Sign-in (`/signin`) and sign-up (`/auth/signup`) pages and forms. */
export const auth = {
  signIn: {
    page: {
      eyebrow: "tab. · expense ledger",
      heading: "Sign in to tab.",
      body: "We'll email you a magic link to sign in, so there's no password to remember.",
    },
    form: {
      stamp: "no password",
      emailLabel: "Email",
      emailPlaceholder: "you@example.com",
      submit: "Email me a magic link →",
      pending: "Sending…",
    },
    sent: {
      stamp: "sent ✓",
      heading: "Check your inbox",
      body: "If that address has a Tab account (or is new), a sign-in link is on its way. It expires in 15 minutes.",
      backHome: "← back home",
    },
    /** Keyed by the `?error=` value the sign-in redirects use. */
    errors: {
      invalid: "That doesn't look like an email address.",
      expired: "That link was already used or has expired. Request a new one below.",
      send: "We couldn't send your sign-in link. Please try again in a bit.",
    },
  },
  signUp: {
    page: {
      heading: "Create your account",
      signingUpAs: "Signing up as {email}",
    },
    form: {
      usernameLabel: "Username",
      usernamePlaceholder: "lowercase, no spaces",
      displayNameLabel: "Display name",
      displayNamePlaceholder: "How friends see you",
      submit: "Create account →",
      pending: "Creating…",
    },
    /** Keyed by the `?error=` value the sign-up redirects use. */
    errors: {
      username: "That username is taken (2–24 chars: a–z, 0–9, underscore).",
      name: "Please enter a display name.",
    },
  },
};
