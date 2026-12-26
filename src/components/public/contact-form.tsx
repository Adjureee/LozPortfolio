"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Send, Loader2 } from "lucide-react";
import { submitContactForm } from "@/app/actions/contact";

export function ContactForm() {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [charCount, setCharCount] = useState(0);
  const MAX_CHARS = 500;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSubmitting(true);

    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      await submitContactForm(formData);
      toast.success("Message received.", {
        description: "Thanks for reaching out — I'll respond shortly."
      });
      form.reset();
      setCharCount(0);
    } catch (err: unknown) {
      toast.error(err instanceof Error ? err.message : "Failed to send message.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 w-full">
      <input
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden="true"
        className="hidden"
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <div className="flex flex-col gap-2">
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
            className="w-full border border-line bg-surface px-4 py-3.5 text-sm text-ink outline-none transition-colors focus:border-accent placeholder:text-muted/60"
          />
        </div>

        <div className="flex flex-col gap-2">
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
            className="w-full border border-line bg-surface px-4 py-3.5 text-sm text-ink outline-none transition-colors focus:border-accent placeholder:text-muted/60"
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <label
            htmlFor="cf-message"
            className="font-mono text-[11px] uppercase tracking-[0.18em] text-muted"
          >
            Message
          </label>
          <span className="font-mono text-[11px] text-muted tabular-nums">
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
          className="w-full resize-none border border-line bg-surface px-4 py-3.5 text-sm text-ink outline-none transition-colors focus:border-accent placeholder:text-muted/60"
        />
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        data-cursor="SEND"
        className="group self-start inline-flex items-center gap-3 rounded-full bg-accent px-8 py-3.5 text-sm font-semibold text-white dark:text-zinc-950 transition-colors duration-200 hover:bg-ink hover:text-paper disabled:opacity-60 disabled:cursor-not-allowed"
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
              size={15}
              className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
            />
          </>
        )}
      </button>
    </form>
  );
}
