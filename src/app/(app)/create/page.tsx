import { createEventAction } from "@/lib/actions";
import { getSessionUser } from "@/lib/auth";
import { signInPath } from "@/lib/sign-in-path";
import { CreateTabForm } from "@/components/create-tab-form";
import AppFrame from "@/components/layout/app-frame";
import { delayStyle } from "@/lib/motion";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { meta } from "@/content/en/meta";
import { create } from "@/content/en/create";

export const metadata: Metadata = meta.create;

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const [{ error }, viewer] = await Promise.all([searchParams, getSessionUser()]);
  if (!viewer) redirect(signInPath("/create"));

  return (
    <AppFrame className="relative pb-20" showNewTab={false}>
      <h1 className="display rise-in text-5xl sm:text-6xl" style={delayStyle(90)}>
        {create.page.heading}
      </h1>
      <p
        className="rise-in mt-3 max-w-md text-lg leading-relaxed text-stone-600"
        style={delayStyle(180)}
      >
        {create.page.body}
      </p>

      <CreateTabForm action={createEventAction} error={error} defaultCurrency={viewer.currency} />
    </AppFrame>
  );
}
