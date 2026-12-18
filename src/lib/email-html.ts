/**
 * The HTML shell every Tab email shares: a paper receipt on the app's
 * background. Takes plain-text copy and escapes all of it, since tab names are
 * typed by users. Email clients drop stylesheets and CSS variables, so styles
 * are inline and the colors repeat the tokens in `src/app/globals.css`. It uses
 * no images: many clients block them, and the torn edge is optional decoration.
 */

interface EmailLink {
  /** Text before the link. */
  text: string;
  url: string;
}

interface EmailLayout {
  wordmark: string;
  heading: string;
  /** Also the hidden first line that inboxes show as the preview. */
  body: string;
  /** Optional bullet list after the body, each item escaped like the rest. */
  list?: string[];
  button: { label: string; url: string };
  /** Small print under the button; each link is shown as its own URL. */
  notes: EmailLink[];
}

const BACKGROUND = "#f3f0e8";
const INK = "#1c1a17";
const MUTED = "#57534e";
const PAPER = "#fffdf6";
const ACCENT = "#0a5c3f";
const RULE = "#cfccc4";

const SANS = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";
const MONO = "ui-monospace,SFMono-Regular,Menlo,Consolas,monospace";

const ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ENTITIES[char]);
}

function noteHtml(note: EmailLink): string {
  const style = `margin:0 0 12px;font-family:${SANS};font-size:13px;line-height:20px;color:${MUTED};`;
  const url = escapeHtml(note.url);
  return `<p style="${style}">${escapeHtml(note.text)}<br><a href="${url}" style="font-family:${MONO};font-size:12px;color:${ACCENT};word-break:break-all;">${url}</a></p>`;
}

function listHtml(items: string[] | undefined): string {
  if (!items || items.length === 0) return "";
  const li = `margin:0 0 8px;font-family:${SANS};font-size:16px;line-height:24px;color:${INK};`;
  return `<ul style="margin:0 0 24px;padding:0 0 0 20px;">${items
    .map((item) => `<li style="${li}">${escapeHtml(item)}</li>`)
    .join("")}</ul>\n`;
}

export function renderEmailHtml(layout: EmailLayout): string {
  const heading = escapeHtml(layout.heading);
  const body = escapeHtml(layout.body);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${heading}</title>
</head>
<body style="margin:0;padding:0;background-color:${BACKGROUND};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${body}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${BACKGROUND}" style="background-color:${BACKGROUND};">
<tr><td align="center" style="padding:40px 16px 48px;">
<table role="presentation" width="480" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:480px;">
<tr><td bgcolor="${PAPER}" style="background-color:${PAPER};padding:28px 32px 20px;text-align:left;">
<p style="margin:0;padding:0 0 20px;border-bottom:1px dashed ${RULE};font-family:${MONO};font-size:20px;line-height:24px;font-weight:600;color:${INK};">${escapeHtml(layout.wordmark)}</p>
<h1 style="margin:28px 0 12px;font-family:${SANS};font-size:24px;line-height:30px;font-weight:600;letter-spacing:-0.02em;color:${INK};word-break:break-word;">${heading}</h1>
<p style="margin:0 0 24px;font-family:${SANS};font-size:16px;line-height:24px;color:${INK};">${body}</p>
${listHtml(layout.list)}<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 28px;">
<tr><td bgcolor="${INK}" style="background-color:${INK};border-radius:6px;mso-padding-alt:13px 24px;">
<a href="${escapeHtml(layout.button.url)}" style="display:inline-block;padding:13px 24px;font-family:${SANS};font-size:15px;line-height:20px;font-weight:600;color:${PAPER};text-decoration:none;">${escapeHtml(layout.button.label)}</a>
</td></tr>
</table>
<div style="border-top:1px dashed ${RULE};padding-top:20px;">
${layout.notes.map(noteHtml).join("\n")}
</div>
</td></tr>
<tr><td height="10" style="height:10px;font-size:0;line-height:0;background-image:linear-gradient(135deg,${PAPER} 5px,transparent 5px),linear-gradient(225deg,${PAPER} 5px,transparent 5px);background-repeat:repeat-x;background-size:14px 10px;background-position:left top;">&nbsp;</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
