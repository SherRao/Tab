/**
 * Locale entry point for server code and tests. It imports every section of a
 * locale (email and metadata included), so client components must not import
 * it — they deep-import `@/content/en/<section>` instead.
 */
import { en, type Content } from "./en";

export type { Content };

export const DEFAULT_LOCALE = "en" as const;
export type Locale = typeof DEFAULT_LOCALE;

const LOCALES: Record<Locale, Content> = { en };

export function getContent(locale: Locale = DEFAULT_LOCALE): Content {
  return LOCALES[locale];
}
