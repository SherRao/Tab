/**
 * The admin API's answers (see src/lib/admin-api.ts): the manifest and the
 * read-only reports. Pure: counts in, contract shapes out. Labels come from
 * content/en/admin.ts.
 */
import { admin } from "@/content/en/admin";
import { CONTRACT_VERSION, type Manifest } from "./admin-contract";

export const REPORT_KEYS = ["overview", "tabs"] as const;
export type ReportKey = (typeof REPORT_KEYS)[number];

export function isReportKey(key: string): key is ReportKey {
  return (REPORT_KEYS as readonly string[]).includes(key);
}

/** Tab declares two reports and nothing to edit: no sections, flags, or uploads. */
export function adminManifest(origin: string): Manifest {
  return {
    contract: CONTRACT_VERSION,
    project: { name: admin.manifest.name, origin },
    sections: [],
    uploads: {},
    flags: [],
    saving: { enabled: false, reason: admin.manifest.savingDisabled },
    uploadMode: "off",
    reports: REPORT_KEYS.map((key) => ({
      key,
      title: admin[key].title,
      description: admin[key].description,
    })),
  };
}
