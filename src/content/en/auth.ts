/** Sign-in (`/signin`) and sign-up (`/auth/signup`) pages and forms. */
export const auth = {
  signIn: {
    page: {
      heading: "Sign in to tab.",
      body: "We'll email you a link to sign in. There's no password to remember.",
    },
    form: {
      emailLabel: "Email",
      emailPlaceholder: "you@example.com",
      submit: "Email me a sign-in link →",
      pending: "Sending…",
    },
    sent: {
      stamp: "sent ✓",
      heading: "Check your inbox",
      body: "If that address has a Tab account (or is new), a sign-in link is on its way. It expires in 15 minutes.",
      backHome: "← Back home",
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
      username:
        "That username is taken or not allowed. Use 2 to 24 letters, numbers, or underscores.",
      name: "Please enter a display name.",
    },
  },
};
