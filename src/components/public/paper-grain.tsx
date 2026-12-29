"use client";

import { useEffect, useState } from "react";

let cachedGrainUrl: string | null = null;

function getGrainTileUrl(): string | null {
  if (typeof document === "undefined") return null;
  if (cachedGrainUrl) return cachedGrainUrl;

  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const image = ctx.createImageData(size, size);
  const data = image.data;
  for (let i = 0; i < data.length; i += 4) {
    const v = Math.floor(Math.random() * 255);
    data[i] = v;
    data[i + 1] = v;
    data[i + 2] = v;
    data[i + 3] = 14;
  }
  ctx.putImageData(image, 0, 0);
  cachedGrainUrl = canvas.toDataURL("image/png");
  return cachedGrainUrl;
}

export function PaperGrain() {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    setUrl(getGrainTileUrl());
  }, []);

  if (!url) return null;

  return (
    <div
      aria-hidden
      className="pointer-events-none fixed inset-0 z-[900] opacity-25 dark:opacity-[0.12]"
      style={{
        backgroundImage: `url(${url})`,
        backgroundRepeat: "repeat",
        backgroundSize: "128px 128px"
      }}
    />
  );
}
