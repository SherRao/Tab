/** Sign-in (`/signin`), sign-up (`/auth/signup`), and its picture step (`/auth/welcome`). */
export const auth = {
  signIn: {
    page: {
      heading: "Sign in to tab.",
      body: "We'll email you a link to sign in. There's no password to remember.",
      bodyWithGoogle:
        "Use your Google account, or we'll email you a link. There's no password to remember.",
    },
    google: {
      submit: "Continue with Google",
      pending: "Opening Google…",
      /** Between the Google button and the email form. */
      or: "or",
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
      google_unverified:
        "Google hasn't verified that account's email, so we can't use it. Get a sign-in link by email instead.",
      google_failed: "Google sign-in didn't work. Try again, or get a sign-in link by email.",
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
    /** The optional picture step after an account is created (`/auth/welcome`). */
    picture: {
      page: {
        heading: "Pick a picture",
        body: "Your picture shows next to your name in every tab. Pick one now, or keep the generated one. You can change it later from your account.",
      },
      form: {
        submit: "Save picture",
        pending: "Saving…",
        skip: "Skip for now",
      },
      errors: {
        picture: "That picture didn't save. Try again, or skip for now.",
      },
    },
  },
};
