"use client";

import { useId, useState } from "react";
import Link from "next/link";
import { Field } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { SubmitButton } from "@/components/ui/submit-button";
import { deleteAccountAction } from "@/lib/account-actions";
import { common } from "@/content/en/common";
import { account } from "@/content/en/account";

const copy = account.data;

/**
 * The "Delete account" control and its dialog. With tabs still owned, the
 * dialog lists them and offers no form. Otherwise the form asks for the
 * username; the server checks it again before anything is removed.
 */
export function DeleteAccountDialog({
  ownedTabs,
}: {
  ownedTabs: { name: string; shareToken: string }[];
}) {
  const [open, setOpen] = useState(false);
  const titleId = useId();
  const usernameId = useId();
  const owns = ownedTabs.length > 0;

  return (
    <>
      <button
        id="account-delete"
        type="button"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        className="btn-ghost btn-sm text-red-700"
      >
        {copy.deleteAccount}
      </button>
      {open && (
        <Modal titleId={titleId} onClose={() => setOpen(false)}>
          <h3 id={titleId} className="text-lg font-medium">
            {owns ? copy.deleteDialog.ownsHeading : copy.deleteDialog.heading}
          </h3>
          {owns ? (
            <>
              <p className="mt-2 text-sm text-stone-500">{copy.deleteDialog.ownsBody}</p>
              <ul className="mt-4 space-y-2">
                {ownedTabs.map((tab) => (
                  <li key={tab.shareToken} className="flex items-center justify-between gap-3">
                    <span className="truncate">{tab.name}</span>
                    <Link href={`/e/${tab.shareToken}/settings`} className="btn-ghost btn-sm">
                      {copy.deleteDialog.manage}
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-6 flex justify-end">
                <button type="button" onClick={() => setOpen(false)} className="btn-ghost">
                  {common.actions.cancel}
                </button>
              </div>
            </>
          ) : (
            <form action={deleteAccountAction} className="mt-2">
              <p className="text-sm text-stone-500">{copy.deleteDialog.body}</p>
              <div className="mt-5">
                <Field label={copy.deleteDialog.usernameLabel} htmlFor={usernameId}>
                  <input
                    id={usernameId}
                    name="username"
                    required
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    className="input-ink mt-1.5"
                  />
                </Field>
              </div>
              <div className="mt-6 flex gap-3">
                <SubmitButton className="btn-ghost flex-1 text-red-700">
                  {copy.deleteDialog.confirm}
                </SubmitButton>
                <button type="button" onClick={() => setOpen(false)} className="btn-ghost">
                  {common.actions.cancel}
                </button>
              </div>
            </form>
          )}
        </Modal>
      )}
    </>
  );
}
