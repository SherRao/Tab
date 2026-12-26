import { expense } from "@/content/en/expense";
import { fill } from "@/content/format";
import { formatCents } from "@/lib/format";
import type { ReceiptProblem } from "@/lib/receipt-payload";
import type { ShareProblem } from "@/lib/share-rules";

const copy = expense.editor;

const AMOUNT_ERRORS = { tax: "invalidTax", tip: "invalidTip", total: "invalidTotal" } as const;

function shareProblemText(problem: ShareProblem, currency: string): string {
  const money = (cents: number) => formatCents(cents, currency);
  switch (problem.kind) {
    case "amount_over":
      return fill(copy.shareIssues.amountOver, {
        sum: money(problem.sumCents),
        total: money(problem.totalCents),
      });
    case "amount_under":
      return fill(copy.shareIssues.amountUnder, {
        sum: money(problem.sumCents),
        missing: money(problem.totalCents - problem.sumCents),
        total: money(problem.totalCents),
      });
    case "percent_not_100":
      return fill(
        problem.afterFixedAmounts
          ? copy.shareIssues.percentNot100AfterFixed
          : copy.shareIssues.percentNot100,
        { percent: problem.sumBasisPoints / 100 },
      );
    case "percent_mixed_with_equal":
      return copy.shareIssues.percentMixedWithEqual;
    case "no_weight":
      return copy.shareIssues.noWeight;
  }
}

/** Why the receipt can't be saved, in words. */
export function receiptProblemText(
  problem: ReceiptProblem,
  { currency, nameOf }: { currency: string; nameOf: (participantId: number) => string },
): string {
  switch (problem.kind) {
    case "amount":
      if (problem.field === "line") {
        return fill(copy.errors.invalidLineAmount, { line: problem.index + 1 });
      }
      return copy.errors[AMOUNT_ERRORS[problem.field]];
    case "share_value":
      return fill(copy.shareIssues.unreadable, { name: nameOf(problem.participantId) });
    case "units_over":
      return copy.shareIssues.unitsOver;
    case "shares":
      return shareProblemText(problem.problem, currency);
  }
}
