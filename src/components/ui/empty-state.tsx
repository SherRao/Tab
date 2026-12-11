import Link from "next/link";

/** Dashed-border empty box: a message line and an optional link under it. */
export function EmptyState({
  message,
  action,
}: {
  message: string;
  action?: { href: string; label: string };
}) {
  return (
    <div className="mt-4 rounded-md border border-dashed border-foreground/25 p-10 text-center">
      <p className="font-medium text-stone-500">{message}</p>
      {action && (
        <Link
          href={action.href}
          className="label-mono mt-2 inline-block text-accent-strong underline-offset-4 hover:underline"
        >
          {action.label}
        </Link>
      )}
    </div>
  );
}
