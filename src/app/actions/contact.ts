"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { isCurrentUserAdmin } from "@/lib/data";
import { createAdminClient } from "@/lib/supabase/admin";

const MAX_MESSAGE_LENGTH = 500; // the same as MAX_CHARS in contact-form.tsx
const LIMIT_WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_SENDER = 3;
const MAX_FROM_EVERYONE = 10; // an address is easy to change, so all senders share a cap too

export async function submitContactForm(formData: FormData) {
  // Honeypot field: silently ignore automated bot submissions
  const honeypot = formData.get("website")?.toString().trim();
  if (honeypot) return;

  const name = formData.get("name")?.toString().trim();
  const email = formData.get("email")?.toString().trim();
  // Browsers send a line break as \r\n, the form's counter sees one character
  const message = formData.get("message")?.toString().replace(/\r\n/g, "\n").trim();

  if (!name || !email || !message) {
    throw new Error("All fields are required");
  }
  if (name.length > 100 || email.length > 254 || message.length > MAX_MESSAGE_LENGTH) {
    throw new Error("Input exceeds maximum allowed length");
  }
  if (!/^\S+@\S+\.\S+$/.test(email)) {
    throw new Error("Please enter a valid email address");
  }

  const supabase = createAdminClient();

  // Counted in the table because server instances on Vercel share no memory
  const { data: recent, error: recentError } = await supabase
    .from("messages")
    .select("email")
    .gte("created_at", new Date(Date.now() - LIMIT_WINDOW_MS).toISOString())
    .limit(MAX_FROM_EVERYONE);

  // Without a count nothing is sent. A bare 404 gives no rows and no error, so check both
  if (recentError || !recent) {
    console.error("Error counting recent messages:", recentError);
    throw new Error("Failed to send message. Please try again later.");
  }

  const fromSender = recent.filter((row) => row.email.toLowerCase() === email.toLowerCase());
  if (recent.length >= MAX_FROM_EVERYONE || fromSender.length >= MAX_PER_SENDER) {
    throw new Error("Too many messages. Please try again in a few minutes.");
  }

  const { error } = await supabase
    .from("messages")
    .insert([{ name, email, message, is_read: false }]);

  if (error) {
    console.error("Error inserting message:", error);
    throw new Error("Failed to send message. Please try again later.");
  }

  revalidatePath("/dashboard/messages");
}

export async function markMessageRead(formData: FormData) {
  if (!(await isCurrentUserAdmin())) {
    redirect("/admin-login");
  }

  const id = formData.get("id")?.toString();
  if (!id) throw new Error("Missing message ID");

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("messages")
    .update({ is_read: true })
    .eq("id", id);

  if (error) {
    console.error("Error marking message as read:", error);
    throw new Error("Failed to update message");
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/messages");
}

export async function deleteMessage(formData: FormData) {
  if (!(await isCurrentUserAdmin())) {
    redirect("/admin-login");
  }

  const id = formData.get("id")?.toString();
  if (!id) throw new Error("Missing message ID");

  const supabase = createAdminClient();
  const { error } = await supabase
    .from("messages")
    .delete()
    .eq("id", id);

  if (error) {
    console.error("Error deleting message:", error);
    throw new Error("Failed to delete message");
  }

  revalidatePath("/dashboard");
  revalidatePath("/dashboard/messages");
}
