const NEW_ISSUE_URL = "https://github.com/SherRao/Tab/issues/new";

/**
 * Prefilled GitHub issue forms. Each `template` is a file in
 * `.github/ISSUE_TEMPLATE/`; a test keeps the names in step.
 */
export const feedbackUrls = {
  bug: `${NEW_ISSUE_URL}?template=bug_report.md`,
  feature: `${NEW_ISSUE_URL}?template=feature_request.md`,
} as const;
