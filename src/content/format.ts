/**
 * Presentation helpers for content templates. Templates use named
 * `{placeholder}` slots; counted nouns use `{ one, other }` records.
 */

export type TemplateValue = string | number;

/** One/other plural forms for a counted noun. */
export interface PluralForms {
  one: string;
  other: string;
}

const PLACEHOLDER = /\{(\w+)\}/g;

function lookup<T>(template: string, vars: Record<string, T>, key: string): T {
  if (!Object.prototype.hasOwnProperty.call(vars, key)) {
    throw new Error(`Missing copy variable "${key}" for template "${template}"`);
  }
  return vars[key];
}

/** Fill every `{name}` slot in `template`; throws if a slot has no value. */
export function fill(template: string, vars: Record<string, TemplateValue>): string {
  return template.replace(PLACEHOLDER, (_, key: string) => String(lookup(template, vars, key)));
}

/**
 * Split `template` into literal text and slot values, so callers can fill slots
 * with non-string values (e.g. React elements) without concatenating fragments.
 * Empty literal segments are dropped.
 */
export function fillParts<T>(template: string, vars: Record<string, T>): Array<string | T> {
  const parts: Array<string | T> = [];
  let last = 0;
  for (const match of template.matchAll(PLACEHOLDER)) {
    const index = match.index ?? 0;
    if (index > last) parts.push(template.slice(last, index));
    parts.push(lookup(template, vars, match[1]));
    last = index + match[0].length;
  }
  if (last < template.length) parts.push(template.slice(last));
  return parts;
}

/**
 * `record[key]` when `key` is one of its own keys, else undefined. For looking
 * up copy by an untrusted code (e.g. a `?error=` query value).
 */
export function ownValue<T extends object>(
  record: T,
  key: string | undefined,
): T[keyof T] | undefined {
  return key != null && Object.hasOwn(record, key) ? record[key as keyof T] : undefined;
}

/** Pick the one/other form for `count`. */
export function plural(count: number, forms: PluralForms): string {
  return count === 1 ? forms.one : forms.other;
}

/** Pick the plural form for `count`, then fill it with `count` plus `vars`. */
export function fillPlural(
  count: number,
  forms: PluralForms,
  vars: Record<string, TemplateValue> = {},
): string {
  return fill(plural(count, forms), { count, ...vars });
}
