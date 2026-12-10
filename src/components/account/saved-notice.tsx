/** Confirms a saved change at the top of the account page. Announced politely. */
export function SavedNotice({ children }: { children: React.ReactNode }) {
  return (
    <p
      role="status"
      className="mt-6 border border-accent/30 bg-accent/10 px-3 py-2 font-mono text-xs text-accent-strong"
    >
      {children}
    </p>
  );
}
