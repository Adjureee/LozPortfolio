import "server-only";

import { isCurrentUserAdmin } from "@/lib/data";

/** What a dashboard action answers: nothing when it worked, or why it did not. In production the page never sees a thrown reason. */
export type Outcome = { error?: string };

/** Makes an action that only runs for the signed-in admin and always answers, so the page can keep what was typed. */
export function asAdmin(work: (formData: FormData) => Promise<void>) {
  return async (formData: FormData): Promise<Outcome> => {
    try {
      if (!(await isCurrentUserAdmin())) {
        return { error: "Nothing was changed, because you are signed out. Sign in in another tab, then press the button here again." };
      }
      await work(formData);
      return {};
    } catch (error) {
      console.error("A dashboard action failed:", error);
      return { error: `Nothing was changed. ${error instanceof Error ? error.message : "Please try again."}` };
    }
  };
}
