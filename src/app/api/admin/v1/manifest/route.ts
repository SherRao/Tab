import { json, signed } from "@/lib/admin-api";
import { adminManifest } from "@/lib/admin-reports";
import { appBaseUrl } from "@/lib/auth";

/** What Tab offers the admin panel: two reports and nothing to edit. */
export const GET = signed(async () => json(adminManifest(appBaseUrl())));
