/** Structured shapes for list-like copy in the content tree. */

export type ComparisonMark = "yes" | "partial" | "no";

/** One capability row; `marks` line up with the comparison columns. */
export interface ComparisonRow {
  label: string;
  note: string;
  marks: ComparisonMark[];
}

export interface Feature {
  title: string;
  copy: string;
}

export interface Step {
  title: string;
  copy: string;
}

/** A hero sample receipt; prices are display strings, not ledger cents. */
export interface SampleReceipt {
  title: string;
  date: string;
  items: Array<{ name: string; price: string }>;
  tax?: string;
  total: string;
}

/** The `/privacy` page: short sections, each a few plain sentences or a list. */
export interface PrivacySection {
  heading: string;
  /** Paragraphs shown before the list. */
  paragraphs?: string[];
  items?: string[];
  /** Label of a link to the public issue form, shown after the paragraphs. */
  link?: string;
}
