"use client";

import { useCallback, useRef } from "react";
import { toast } from "sonner";
import type { Outcome } from "@/lib/as-admin";

export function ActionForm({ 
  action, 
  children, 
  successMessage = "Saved successfully!",
  className = ""
}: { 
  action: (formData: FormData) => Promise<Outcome>; 
  children: React.ReactNode; 
  successMessage?: string;
  className?: string;
}) {
  const failed = useRef(false);

  const handleAction = async (formData: FormData) => {
    let error: string | undefined;
    try {
      ({ error } = await action(formData));
    } catch {
      error = "The server did not answer. Look in another tab whether it was saved before you press the button again.";
    }
    failed.current = error !== undefined;
    if (error) toast.error(error);
    else toast.success(successMessage);
  };

  /* React empties a form after its action, also after one that failed. Its own onReset is silent at that moment. */
  const keepTyped = useCallback((form: HTMLFormElement | null) => {
    form?.addEventListener("reset", (event) => { if (failed.current) event.preventDefault(); });
  }, []);

  return (
    <form ref={keepTyped} action={handleAction} className={className}>
      {children}
    </form>
  );
}
