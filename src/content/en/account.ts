import type { AvatarPreset } from "@/lib/avatar-presets";

/** The signed-in user's account page (`/account`), in render order. */
export const account = {
  heading: "Account",
  intro: "How you show up in every tab.",

  /** Keyed by the page's `?saved=` value; other values are ignored. */
  saved: {
    profile: "Saved. Your tabs show your new details.",
    sessions: "Signed out of your other sessions.",
    currency: "Saved. New tabs start in this currency.",
  },
  /** Keyed by the page's `?error=` value; other values are ignored. */
  errors: {
    display_name_required: "Enter a display name of up to {nameMax} characters.",
    username_invalid:
      "Usernames are {usernameMin} to {usernameMax} letters, numbers, or underscores.",
    username_taken: "That username is taken. Try another.",
    avatar_invalid: "That picture isn't one of the choices. Pick another.",
    currency_invalid: "That currency isn't one of the choices. Pick another.",
  },

  profile: {
    heading: "Profile",
    displayName: "Display name",
    displayNameHint: "Shown next to you in every tab.",
    /** The username as shown under the display name. */
    handle: "@{username}",
    username: "Username",
    usernameHint:
      "Lets people find you when adding someone. {usernameMin} to {usernameMax} letters, numbers, or underscores.",
  },

  picture: {
    heading: "Picture",
    hint: "Shown next to your name inside tabs.",
    generated: "Generated",
    generatedHint: "Made from your account. It stays the same if you change your name.",
    upload: "Upload a picture",
    /** Screen-reader names for each preset, keyed by slug. */
    presets: {
      otter: "Otter",
      fox: "Fox",
      cat: "Cat",
      shiba: "Shiba",
      rabbit: "Rabbit",
      bear: "Bear",
      panda: "Panda",
      penguin: "Penguin",
      owl: "Owl",
      frog: "Frog",
      "red-panda": "Red panda",
      capybara: "Capybara",
      whale: "Whale",
      duck: "Duck",
      sheep: "Sheep",
      lion: "Lion",
      tiger: "Tiger",
      hamster: "Hamster",
      octopus: "Octopus",
      flamingo: "Flamingo",
      monkey: "Monkey",
      giraffe: "Giraffe",
      alpaca: "Alpaca",
      cow: "Cow",
    } satisfies Record<AvatarPreset, string>,
  },

  signIn: {
    heading: "Sign-in",
    email: "Email",
    emailHint: "You sign in with a link sent here.",
    changeEmail: "Change",
    otherSessions: "Other sessions",
    otherSessionsHint:
      "Sign out everywhere else, like a lost phone or a shared computer. You stay signed in here.",
    signOutOthers: "Sign out other sessions",
    signingOut: "Signing out…",
  },

  preferences: {
    heading: "Preferences",
    paymentHandles: "Payment handles",
    paymentHandlesHint: "Venmo, PayPal, or similar, shown when someone settles up with you.",
    paymentHandlesPlaceholder: "@your-handle",
    currency: "Default currency",
    currencyHint: "Used for new tabs you start.",
    notifications: "Email notifications",
    notificationsHint: "Hear about new receipts and payments in your tabs.",
  },

  data: {
    heading: "Your data",
    export: "Export my data",
    exportHint: "Download your tabs, receipts, and payments.",
    deleteAccount: "Delete account",
    deleteAccountHint: "Remove your account for good.",
  },
};
