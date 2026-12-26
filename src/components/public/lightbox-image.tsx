"use client";

import { useState, useEffect, useRef } from "react";
import Image from "next/image";
import { X } from "lucide-react";
import { useLenis } from "lenis/react";

interface LightboxImageProps {
  src: string;
  alt: string;
  containerClassName?: string;
  imageClassName?: string;
  priority?: boolean;
  sizes?: string;
}

export function LightboxImage({
  src,
  alt,
  containerClassName = "",
  imageClassName = "",
  priority = false,
  sizes = "(max-width: 768px) 95vw, 85vw"
}: LightboxImageProps) {
  const [isOpen, setIsOpen] = useState(false);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const lenis = useLenis();

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = "hidden";
    lenis?.stop();
    closeBtnRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsOpen(false);
    };
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      document.body.style.overflow = "";
      lenis?.start();
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, lenis]);

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        data-cursor="ZOOM"
        aria-label={`Inspect ${alt} fullscreen`}
        className={`block w-full text-left cursor-zoom-in ${containerClassName}`}
      >
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          className={imageClassName}
          priority={priority}
        />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={alt}
          data-lenis-prevent="true"
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/95 p-4 md:p-12 cursor-zoom-out backdrop-blur-sm"
          onClick={() => setIsOpen(false)}
        >
          <button
            ref={closeBtnRef}
            type="button"
            className="absolute top-6 right-6 z-50 text-white/70 hover:text-white transition-colors p-2.5 bg-white/10 rounded-full focus:outline-none focus:ring-2 focus:ring-accent"
            onClick={(e) => {
              e.stopPropagation();
              setIsOpen(false);
            }}
            aria-label="Close fullscreen image"
          >
            <X size={22} />
          </button>

          <div
            className="relative w-full h-full max-w-7xl mx-auto cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={src}
              alt={alt}
              fill
              className="object-contain"
              priority
              sizes="100vw"
            />
          </div>
        </div>
      )}
    </>
  );
}
