"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useState } from "react";
import type { DeleteAccountState } from "../../app/(platform)/account/actions";
import { matchesDeletionPhrase } from "../../lib/auth/deletion-phrase.ts";
import { Notice } from "../workspace/FormControls";
import forms from "../workspace/forms.module.css";
import styles from "./account.module.css";

/** Confirms by repeating the shown phrase; the server checks it and every other rule again. */
export default function DeleteAccountForm({ phrase, action }: { phrase: string; action: (previous: DeleteAccountState, formData: FormData) => Promise<DeleteAccountState> }) {
  const [state, formAction, pending] = useActionState(action, { error: null });
  const [typed, setTyped] = useState("");
  return (
    <form action={formAction} className={styles.deleteForm}>
      {state.error && <div role="alert"><Notice tone="warning">{state.error}</Notice></div>}
      <div className={forms.field}>
        <label htmlFor="confirm-account" className={forms.label}>Za potvrdu upišite: {phrase}</label>
        <input id="confirm-account" name="confirmation" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={320} value={typed} onChange={(event) => setTyped(event.target.value)} disabled={pending} />
      </div>
      <button type="submit" className={forms.dangerButton} disabled={!matchesDeletionPhrase(typed, phrase) || pending}>
        <Trash2 size={15} aria-hidden="true" />{pending ? "Brisanje…" : "Trajno obriši nalog"}
      </button>
    </form>
  );
}
