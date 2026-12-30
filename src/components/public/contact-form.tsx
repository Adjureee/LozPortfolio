"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Send, Loader2 } from "lucide-react";
import { submitContactForm } from "@/app/actions/contact";

/** The one notice that tells what became of a message while its form is out of sight. */
export const NOTICE = "message";

/** What the server would send back and a browser lets through. */
const wrongWith = (field: HTMLInputElement) =>
  !field.value.trim() ? "Please fill out this field." : field.name === "email" && !/^\S+@\S+\.\S+$/.test(field.value.trim()) ? "This address needs a dot after the @, like name@example.com." : "";

/** How many letters stand in the form, which is all that anything beside the server is told about them. */
const lettersIn = (form: HTMLFormElement) => ["name", "email", "message"].reduce((n, field) => n + (form.elements.namedItem(field) as HTMLInputElement).value.length, 0);

export function ContactForm({
  onSuccess,
  onLetters,
  onSending,
  variant = "editorial"
}: {
  /** The server has the message. */
  onSuccess?: () => void;
  /** So many letters stand in the form now, and where the field is that was written in. Never what they say. */
  onLetters?: (letters: number, field: DOMRect) => void;
  /** The message is on its way, or an answer came: yes or no. */
  onSending?: (sending: boolean) => void;
  variant?: "editorial" | "signal";
}) {
  const isSignal = variant === "signal";
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [charCount, setCharCount] = useState(0);
  const [outcome, setOutcome] = useState<{ state: "sent" | "failed"; text: string } | null>(null);
  const MAX_CHARS = 500;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;
    const form = event.currentTarget, wrong = ["name", "email", "message"].map((name) => form.elements.namedItem(name) as HTMLInputElement).find(wrongWith);
    if (wrong) {
      wrong.setCustomValidity(wrongWith(wrong));
      wrong.reportValidity();
      return;
    }
    setIsSubmitting(true);
    setOutcome(null);
    toast.dismiss(NOTICE);
    onSending?.(true);

    const formData = new FormData(form);
    /* the visitor may be somewhere else by the time the answer comes: in another place, or further up the page */
    const away = () => { const { top, bottom } = form.getBoundingClientRect(); return isSignal && (bottom <= 0 || top >= window.innerHeight); };
    try {
      await submitContactForm(formData);
      if (isSignal) setOutcome({ state: "sent", text: "Message received. Thank you, I'll reply by email." });
      if (!isSignal || away()) toast.success("Message received.", {
        id: NOTICE,
        description: isSignal ? "Thank you, I'll reply by email." : "Thanks for reaching out — I'll respond shortly."
      });
      form.reset();
      setCharCount(0);
      onSuccess?.();
    } catch (err: unknown) {
      /* production builds hide the server's own wording, so this form brings its own */
      if (isSignal) setOutcome({ state: "failed", text: "Your message was not sent. Please try again in a moment." });
      if (away()) toast.error("Your message was not sent.", { id: NOTICE, description: "It is still in the form under Contact.", duration: 12000 });
      else if (!isSignal) toast.error(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setIsSubmitting(false);
      onSending?.(false);
    }
  }

  if (isSignal) {
    return (
      <form method="post" onSubmit={handleSubmit} onInput={(e) => { (e.target as HTMLInputElement).setCustomValidity(""); onLetters?.(lettersIn(e.currentTarget), (e.target as Element).getBoundingClientRect()); }} className="sg-form" aria-busy={isSubmitting}>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
        <label>
          Name
          <input type="text" id="cf-name" name="name" required readOnly={isSubmitting} maxLength={100} autoComplete="name" />
        </label>
        <label>
          Email
          <input type="email" id="cf-email" name="email" required readOnly={isSubmitting} maxLength={254} autoComplete="email" />
        </label>
        <label>
          Message <output>{charCount}/{MAX_CHARS}</output>
          <textarea id="cf-message" name="message" required readOnly={isSubmitting} rows={4} maxLength={MAX_CHARS} onChange={(e) => setCharCount(e.target.value.length)} />
        </label>
        <div className="sg-actions">
          {/* not `disabled`: that would take the focus away from someone who sends with the keyboard */}
          <button type="submit" aria-disabled={isSubmitting}>
            {isSubmitting ? "Sending" : "Send message"}
          </button>
          <p role="status" data-state={outcome?.state}>{isSubmitting ? "Sending your message" : outcome?.text}</p>
        </div>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4 w-full">
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="cf-name"
            className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted"
          >
            Your Name
          </label>
          <input
            type="text"
            id="cf-name"
            name="name"
            required
            placeholder="Alex Rivera"
            className="w-full border px-3.5 py-2.5 text-sm outline-none transition-colors border-line bg-surface px-4 py-3.5 text-ink focus:border-accent placeholder:text-muted/60"
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <label
            htmlFor="cf-email"
            className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted"
          >
            Email Address
          </label>
          <input
            type="email"
            id="cf-email"
            name="email"
            required
            placeholder="you@example.com"
            className="w-full border px-3.5 py-2.5 text-sm outline-none transition-colors border-line bg-surface px-4 py-3.5 text-ink focus:border-accent placeholder:text-muted/60"
          />
        </div>
      </div>

      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <label
            htmlFor="cf-message"
            className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted"
          >
            Message
          </label>
          <span
            className="font-mono text-[11px] tabular-nums text-muted"
          >
            {charCount}/{MAX_CHARS}
          </span>
        </div>
        <textarea
          id="cf-message"
          name="message"
          required
          rows={5}
          maxLength={MAX_CHARS}
          placeholder="Tell me about your project, role, or timeline."
          onChange={(e) => setCharCount(e.target.value.length)}
          className="w-full resize-none border px-3.5 py-2.5 text-sm outline-none transition-colors border-line bg-surface px-4 py-3.5 text-ink focus:border-accent placeholder:text-muted/60"
        />
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        data-cursor="SEND"
        className="group self-start inline-flex items-center gap-2.5 text-sm font-semibold transition-colors duration-200 disabled:opacity-60 disabled:cursor-not-allowed rounded-full bg-accent px-8 py-3.5 text-white dark:text-zinc-950 hover:bg-ink hover:text-paper"
      >
        {isSubmitting ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            Sending
          </>
        ) : (
          <>
            <span>Send message</span>
            <Send
              size={14}
              className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </>
        )}
      </button>
    </form>
  );
}
