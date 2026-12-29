"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Send, Loader2 } from "lucide-react";
import { submitContactForm } from "@/app/actions/contact";

export function ContactForm({
  onSuccess,
  variant = "editorial"
}: {
  onSuccess?: () => void;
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
    setIsSubmitting(true);
    setOutcome(null);

    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      await submitContactForm(formData);
      if (isSignal) setOutcome({ state: "sent", text: "Message received. Thank you, I'll reply by email." });
      else toast.success("Message received.", {
        description: "Thanks for reaching out — I'll respond shortly."
      });
      form.reset();
      setCharCount(0);
      onSuccess?.();
    } catch (err: unknown) {
      /* production builds hide the server's own wording, so this form brings its own */
      if (isSignal) setOutcome({ state: "failed", text: "Your message was not sent. Please try again in a moment." });
      else toast.error(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setIsSubmitting(false);
    }
  }

  if (isSignal) {
    return (
      <form method="post" onSubmit={handleSubmit} className="sg-form" aria-busy={isSubmitting}>
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="hidden" />
        <label>
          Name
          <input type="text" id="cf-name" name="name" required maxLength={100} autoComplete="name" />
        </label>
        <label>
          Email
          <input type="email" id="cf-email" name="email" required maxLength={254} autoComplete="email" />
        </label>
        <label>
          Message <output>{charCount}/{MAX_CHARS}</output>
          <textarea id="cf-message" name="message" required rows={4} maxLength={MAX_CHARS} onChange={(e) => setCharCount(e.target.value.length)} />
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
