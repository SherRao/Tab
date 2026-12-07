import { release } from "@/lib/release";

/** The live release, stamped like a receipt tag; links to its GitHub release. */
export function ReleaseTag() {
  return (
    <a
      href={release.url}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-block rounded-[3px] border border-foreground/15 px-1.5 py-px font-mono text-[10px] tracking-[0.08em] text-stone-500 transition hover:border-foreground/40 hover:text-foreground focus-visible:border-foreground/40 focus-visible:text-foreground"
    >
      {release.tag}
    </a>
  );
}
