"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import type { Visitor } from "@/lib/types";

type MapboxPopup = {
  setHTML: (html: string) => MapboxPopup;
};

type MapboxMarker = {
  setLngLat: (lngLat: [number, number]) => MapboxMarker;
  setPopup: (popup: MapboxPopup) => MapboxMarker;
  addTo: (map: MapboxMap) => MapboxMarker;
  remove: () => void;
};

type MapboxMap = {
  addControl: (control: unknown, position?: string) => void;
  on: (event: string, cb: (err?: { error?: { message?: string } }) => void) => void;
  remove: () => void;
};

type MapboxGlApi = {
  accessToken: string;
  Map: new (opts: Record<string, unknown>) => MapboxMap;
  NavigationControl: new (opts?: Record<string, unknown>) => unknown;
  Marker: new (opts?: Record<string, unknown>) => MapboxMarker;
  Popup: new (opts?: Record<string, unknown>) => MapboxPopup;
};

declare global {
  interface Window {
    mapboxgl?: MapboxGlApi;
  }
}

const MAPBOX_VERSION = "v3.37.0";
let mapboxPromise: Promise<MapboxGlApi> | null = null;

function loadMapbox(): Promise<MapboxGlApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Window unavailable"));
  }
  if (window.mapboxgl) {
    return Promise.resolve(window.mapboxgl);
  }
  if (mapboxPromise) return mapboxPromise;

  mapboxPromise = new Promise<MapboxGlApi>((resolve, reject) => {
    if (!document.querySelector('link[data-mapbox-css="1"]')) {
      const link = document.createElement("link");
      link.rel = "stylesheet";
      link.href = `https://api.mapbox.com/mapbox-gl-js/${MAPBOX_VERSION}/mapbox-gl.css`;
      link.dataset.mapboxCss = "1";
      document.head.appendChild(link);
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-mapbox-js="1"]');
    if (existing) {
      existing.addEventListener("load", () => {
        if (window.mapboxgl) resolve(window.mapboxgl);
        else reject(new Error("Mapbox GL failed to initialize"));
      });
      existing.addEventListener("error", () => reject(new Error("Failed to load Mapbox GL script")));
      return;
    }

    const script = document.createElement("script");
    script.src = `https://api.mapbox.com/mapbox-gl-js/${MAPBOX_VERSION}/mapbox-gl.js`;
    script.async = true;
    script.defer = true;
    script.dataset.mapboxJs = "1";
    script.onload = () => {
      if (window.mapboxgl) resolve(window.mapboxgl);
      else reject(new Error("Mapbox GL failed to initialize"));
    };
    script.onerror = () => {
      mapboxPromise = null;
      reject(new Error("Failed to load Mapbox GL script"));
    };
    document.head.appendChild(script);
  });

  return mapboxPromise;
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

  const accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN?.trim() || "";

  const markers = useMemo(
    () => visitors.filter((v) => v.latitude !== null && v.longitude !== null),
    [visitors]
  );

  useEffect(() => {
    if (!accessToken) {
      setError("Missing NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN environment variable.");
      return;
    }
    if (!mapContainerRef.current) return;

    let cancelled = false;
    let mapInstance: MapboxMap | null = null;
    const createdMarkers: MapboxMarker[] = [];

    loadMapbox()
      .then((mapboxgl) => {
        if (cancelled || !mapContainerRef.current) return;
        setError(null);

        mapboxgl.accessToken = accessToken;

        const map = new mapboxgl.Map({
          container: mapContainerRef.current,
          style: "mapbox://styles/mapbox/dark-v11",
          center: [0, 20],
          zoom: 1.5,
          minZoom: 1.2,
          projection: "mercator"
        });
        mapInstance = map;

        map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");

        map.on("error", (event) => {
          const msg = event?.error?.message;
          if (msg && !cancelled) {
            setError(msg);
          }
        });

        for (const visitor of markers) {
          const el = document.createElement("div");
          el.style.width = "14px";
          el.style.height = "14px";
          el.style.borderRadius = "9999px";
          el.style.backgroundColor = "rgba(92, 201, 190, 0.8)";
          el.style.border = "2px solid #5cc9be";
          el.style.boxShadow = "0 0 10px rgba(92, 201, 190, 0.7)";
          el.style.cursor = "pointer";

          const city = escapeHtml(visitor.city || "Unknown");
          const country = escapeHtml(visitor.country || "Unknown");
          const ip = escapeHtml(visitor.ip_address || "");

          const popup = new mapboxgl.Popup({ offset: 14 }).setHTML(
            `<div style="padding:4px 6px;min-width:150px;color:#121618;font-family:sans-serif;">
              <p style="margin:0 0 2px;font-weight:700;font-size:15px;">${city}</p>
              <p style="margin:0 0 8px;color:#5f6568;font-size:12px;">${country}</p>
              <div style="background:#f4f1ea;padding:4px 6px;border-radius:4px;font-family:monospace;font-size:11px;color:#107d88;">
                ID: ${ip}
              </div>
            </div>`
          );

          const marker = new mapboxgl.Marker({ element: el })
            .setLngLat([visitor.longitude!, visitor.latitude!])
            .setPopup(popup)
            .addTo(map);

          createdMarkers.push(marker);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unable to load Mapbox.");
        }
      });

    return () => {
      cancelled = true;
      for (const m of createdMarkers) {
        m.remove();
      }
      if (mapInstance) {
        mapInstance.remove();
      }
    };
  }, [accessToken, markers]);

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
