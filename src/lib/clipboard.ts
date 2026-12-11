/**
 * Put `text` on the clipboard, falling back to `execCommand` where the
 * Clipboard API is missing or refuses. Resolves false when neither copied, so
 * the caller can tell the user.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Not swallowed: the fallback's result is what gets reported.
    return copyWithSelection(text);
  }
}

function copyWithSelection(text: string): boolean {
  const el = document.createElement("textarea");
  el.value = text;
  document.body.appendChild(el);
  try {
    el.select();
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    document.body.removeChild(el);
  }
}
