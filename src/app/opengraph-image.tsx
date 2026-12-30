import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "John Lyold Lozada, portfolio";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

/** A still of the About page: the card with the tech stack out, drawn by the page's own engine. A new photo or name in the CMS, or another stack, needs a new still. */
export default async function OpenGraphImage() {
  const card = await readFile(join(process.cwd(), "src/app/share-card.jpg"));
  return new Response(new Uint8Array(card), { headers: { "content-type": contentType } });
}
