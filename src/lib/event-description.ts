/** The longest tab description, in characters. */
export const MAX_DESCRIPTION_LEN = 500;

type ParsedEventDescription = { ok: true; description: string | null } | { ok: false };

/**
 * Normalize a submitted tab description. Line endings become `\n` (browsers
 * submit `\r\n`), the edges are trimmed, and blank means no description. The
 * length is checked after normalizing, so it matches what the person typed.
 */
export function parseEventDescription(raw: string): ParsedEventDescription {
  const description = raw.replace(/\r\n?/g, "\n").trim();
  if (description.length > MAX_DESCRIPTION_LEN) return { ok: false };
  return { ok: true, description: description || null };
}
