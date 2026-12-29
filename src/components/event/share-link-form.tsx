"use client";

import { useId, useState } from "react";
import { regenerateShareLinkAction } from "@/lib/actions";
import { Modal } from "@/components/ui/modal";
import { SectionCard } from "@/components/ui/section-card";
import { SettingRow } from "@/components/ui/setting-row";
import { SubmitButton } from "@/components/ui/submit-button";
import { Notice } from "@/components/ui/notice";
import { common } from "@/content/en/common";
import { event } from "@/content/en/event";

const copy = event.settings.sharing;

/**
 * The tab's share link and the owner's control to replace it, after a
 * confirmation. It is its own form, separate from the settings save. While the
 * settings form has unsaved edits, replacing is held back, since the page
 * moves to the new link and those edits would be lost.
 */
export function ShareLinkForm({ token, unsaved = false }: { token: string; unsaved?: boolean }) {
  const [confirming, setConfirming] = useState(false);
  const titleId = useId();

  return (
    <SectionCard heading={copy.heading}>
      <form action={regenerateShareLinkAction}>
        {/* React puts a hidden field first in the form; this keeps the row the first child. */}
        <div>
          <SettingRow label={copy.link} hint={copy.regenerateHint}>
            <div className="flex flex-wrap items-center gap-3">
              <input type="hidden" name="token" value={token} />
              <code className="font-mono text-sm text-stone-600">/e/{token}</code>
              <button
                type="button"
                onClick={() => setConfirming(true)}
                className="btn-ghost btn-sm"
              >
                {copy.regenerate}
              </button>
            </div>
          </SettingRow>
        </div>
        {confirming && (
          <Modal titleId={titleId} onClose={() => setConfirming(false)}>
            <h3 id={titleId} className="text-lg font-medium">
              {copy.regenerateConfirm}
            </h3>
            <p className="mt-3 text-sm leading-relaxed text-stone-500">
              {copy.regenerateConfirmDetail}
            </p>
            {unsaved && (
              <Notice tone="warning" role="alert" className="mt-4">
                {copy.regenerateUnsaved}
              </Notice>
            )}
            <div className="mt-6 flex gap-3">
              {!unsaved && (
                <SubmitButton pendingText={common.pending.saving} className="btn-ink flex-1">
                  {copy.regenerateConfirmAction}
                </SubmitButton>
              )}
              <button
                type="button"
                autoFocus
                onClick={() => setConfirming(false)}
                className="btn-ghost"
              >
                {common.actions.cancel}
              </button>
            </div>
          </Modal>
        )}
      </form>
    </SectionCard>
  );
}
