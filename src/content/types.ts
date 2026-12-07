/** Structured shapes for list-like copy in the content tree. */

export type ComparisonMark = "yes" | "partial" | "no";

/** One capability row; `marks` line up with the comparison columns. */
export interface ComparisonRow {
  label: string;
  note: string;
  marks: ComparisonMark[];
}

export interface Feature {
  num: string;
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
