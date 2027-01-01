// Edit this file to rebrand the app. Everything user-facing that names the
// product, links in the nav, or picks the default theme reads from here.

export type AccentTheme = {
  id: string;
  label: string;
  hex: string;
};

export type NavItem = {
  href: string;
  label: string;
};

export const siteConfig = {
  name: "Cabin Scheduler - Book your time at the cabin.",
  // Public: shown in link previews and on the login page, so keep it generic.
  description: "Book your time at the cabin!",
  footer: "",

  // Shows "Forgot password?" on the login page. Set up custom SMTP in Supabase
  // before turning this on, or the reset emails won't reach the family.
  showForgotPassword: false,

  // Links shown in the header once signed in.
  // Empty because the cabin tabs handle navigation.
  nav: [] as NavItem[],

  // Dark mode is on for new visitors when true.
  defaultDarkMode: false,

  // Accent colors offered by the header color picker. The first entry is the
  // default and must match `--accent` in src/app/theme.css.
  accentThemes: [
    { id: "dark-green", label: "Dark Green", hex: "#166534" },
    { id: "orange", label: "Orange", hex: "#ff6600" },
    { id: "blue", label: "Blue", hex: "#2563eb" },
    { id: "indigo", label: "Indigo", hex: "#4f46e5" },
    { id: "purple", label: "Purple", hex: "#7c3aed" },
    { id: "red", label: "Red", hex: "#dc2626" },
    { id: "yellow", label: "Yellow", hex: "#d97706" },
    { id: "green", label: "Green", hex: "#16a34a" },
  ] satisfies AccentTheme[],
};
