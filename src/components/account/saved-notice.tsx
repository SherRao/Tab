import { Notice } from "@/components/ui/notice";

/** Confirms a saved change at the top of the account page. Announced politely. */
export function SavedNotice({ children }: { children: React.ReactNode }) {
  return (
    <Notice tone="success" role="status" className="mt-6">
      {children}
    </Notice>
  );
}
