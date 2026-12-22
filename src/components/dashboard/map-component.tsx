"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { Visitor } from "@/lib/types";

type GoogleMapsApi = {
  maps: {
    Map: new (el: HTMLElement, opts: Record<string, unknown>) => {
      setCenter: (pos: { lat: number; lng: number }) => void;
    };
    Marker: new (opts: Record<string, unknown>) => {
      addListener: (event: string, cb: () => void) => void;
      setMap: (map: unknown) => void;
    };
    InfoWindow: new (opts?: Record<string, unknown>) => {
      setContent: (html: string) => void;
      open: (opts: { map: unknown; anchor: unknown }) => void;
      close: () => void;
    };
    SymbolPath: { CIRCLE: unknown };
  };
};

declare global {
  interface Window {
    google?: GoogleMapsApi;
  }
}

const DARK_MAP_STYLE = [
  { elementType: "geometry", stylers: [{ color: "#0f1214" }] },
  { elementType: "labels.text.stroke", stylers: [{ color: "#0f1214" }] },
  { elementType: "labels.text.fill", stylers: [{ color: "#6f777d" }] },
  { featureType: "administrative", elementType: "geometry.stroke", stylers: [{ color: "#2b3136" }] },
  { featureType: "administrative.country", elementType: "labels.text.fill", stylers: [{ color: "#9ba09d" }] },
  { featureType: "poi", stylers: [{ visibility: "off" }] },
  { featureType: "road", elementType: "geometry", stylers: [{ color: "#1c2126" }] },
  { featureType: "road", elementType: "labels", stylers: [{ visibility: "off" }] },
  { featureType: "transit", stylers: [{ visibility: "off" }] },
  { featureType: "water", elementType: "geometry", stylers: [{ color: "#07090b" }] },
  { featureType: "water", elementType: "labels.text.fill", stylers: [{ color: "#4d5459" }] }
];

let googleMapsPromise: Promise<GoogleMapsApi> | null = null;

function loadGoogleMaps(apiKey: string): Promise<GoogleMapsApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Window unavailable"));
  }
  if (window.google?.maps) {
    return Promise.resolve(window.google);
  }
  if (googleMapsPromise) return googleMapsPromise;

  googleMapsPromise = new Promise<GoogleMapsApi>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>('script[data-google-maps="1"]');
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.google?.maps) resolve(window.google);
        else reject(new Error("Google Maps failed to initialize"));
      });
      existing.addEventListener("error", () => reject(new Error("Failed to load Google Maps script")));
      return;
    }

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&v=weekly`;
    script.async = true;
    script.defer = true;
    script.dataset.googleMaps = "1";
    script.onload = () => {
      if (window.google?.maps) resolve(window.google);
      else reject(new Error("Google Maps failed to initialize"));
    };
    script.onerror = () => {
      googleMapsPromise = null;
      reject(new Error("Failed to load Google Maps script"));
    };
    document.head.appendChild(script);
  });

  return googleMapsPromise;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export default function MapComponent({ visitors }: { visitors: Visitor[] }) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const [error, setError] = useState<string | null>(null);

  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() || "";

  const markers = useMemo(
    () => visitors.filter((v) => v.latitude !== null && v.longitude !== null),
    [visitors]
  );

  useEffect(() => {
    if (!apiKey) {
      setError("Missing NEXT_PUBLIC_GOOGLE_MAPS_API_KEY environment variable.");
      return;
    }
    if (!mapContainerRef.current) return;

    let cancelled = false;
    const createdMarkers: Array<{ setMap: (m: unknown) => void }> = [];

    loadGoogleMaps(apiKey)
      .then((google) => {
        if (cancelled || !mapContainerRef.current) return;
        setError(null);

        const map = new google.maps.Map(mapContainerRef.current, {
          center: { lat: 20, lng: 0 },
          zoom: 2,
          minZoom: 2,
          disableDefaultUI: false,
          streetViewControl: false,
          mapTypeControl: false,
          fullscreenControl: true,
          styles: DARK_MAP_STYLE,
          backgroundColor: "#0f1214"
        });

        const infoWindow = new google.maps.InfoWindow();

        for (const visitor of markers) {
          const marker = new google.maps.Marker({
            position: { lat: visitor.latitude!, lng: visitor.longitude! },
            map,
            title: `${visitor.city || "Unknown"}, ${visitor.country || "Unknown"}`,
            icon: {
              path: google.maps.SymbolPath.CIRCLE,
              scale: 7,
              fillColor: "#5cc9be",
              fillOpacity: 0.75,
              strokeColor: "#5cc9be",
              strokeWeight: 2
            }
          });

          marker.addListener("click", () => {
            const city = escapeHtml(visitor.city || "Unknown");
            const country = escapeHtml(visitor.country || "Unknown");
            const ip = escapeHtml(visitor.ip_address || "");
            infoWindow.setContent(
              `<div style="padding:4px 6px;min-width:150px;color:#121618;font-family:sans-serif;">
                <p style="margin:0 0 2px;font-weight:700;font-size:15px;">${city}</p>
                <p style="margin:0 0 8px;color:#5f6568;font-size:12px;">${country}</p>
                <div style="background:#f4f1ea;padding:4px 6px;border-radius:4px;font-family:monospace;font-size:11px;color:#107d88;">
                  ID: ${ip}
                </div>
              </div>`
            );
            infoWindow.open({ map, anchor: marker });
          });

          createdMarkers.push(marker);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load Google Maps.");
        }
      });

    return () => {
      cancelled = true;
      for (const m of createdMarkers) {
        m.setMap(null);
      }
    };
  }, [apiKey, markers]);

  return (
    <div className="w-full bg-ink/5 border border-line rounded-lg p-4 flex flex-col items-center justify-center mb-10 overflow-hidden relative">
      <div className="w-full flex justify-between items-center mb-4 px-4">
        <h3 className="font-display text-xl text-ink uppercase tracking-widest">Global Reach</h3>
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-accent drop-shadow-[0_0_4px_var(--accent)] animate-pulse" />
          <span className="text-xs text-muted uppercase tracking-wider">
            {markers.length} Locations Mapped
          </span>
        </div>
      </div>

      <div
        className="w-full relative z-0 rounded border border-line overflow-hidden bg-[#0f1214]"
        style={{ height: "450px" }}
      >
        {error ? (
          <div className="flex h-full w-full items-center justify-center px-6 text-center text-sm text-muted">
            {error}
          </div>
        ) : (
          <div ref={mapContainerRef} className="h-full w-full" />
        )}
      </div>
    </div>
  );
}
