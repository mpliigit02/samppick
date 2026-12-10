"use client";

import { useEffect, useRef, useState } from "react";
import { ExternalLink, MapPin } from "lucide-react";

declare global {
  interface Window {
    google?: any;
    __samppickGoogleMapsPromise?: Promise<any>;
  }
}

function loadGoogleMaps(apiKey: string): Promise<any> {
  if (typeof window === "undefined") return Promise.reject();
  if (window.google?.maps) return Promise.resolve(window.google);
  if (window.__samppickGoogleMapsPromise) return window.__samppickGoogleMapsPromise;

  window.__samppickGoogleMapsPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(apiKey)}&language=id&region=ID`;
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.google?.maps) resolve(window.google);
      else reject(new Error("Google Maps SDK gagal dimuat."));
    };
    script.onerror = () => reject(new Error("Gagal memuat Google Maps."));
    document.head.appendChild(script);
  });

  return window.__samppickGoogleMapsPromise;
}

export function GoogleMapView({
  lat,
  lng,
  accuracy,
  onChange,
}: {
  lat: number;
  lng: number;
  accuracy?: number | null;
  onChange?: (a: number, b: number) => void;
}) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";
  const containerRef = useRef<HTMLDivElement>(null);
  const latestRef = useRef({ lat, lng, accuracy, onChange });
  latestRef.current = { lat, lng, accuracy, onChange };

  const syncRef = useRef<(() => void) | undefined>(undefined);
  const [sdkFailed, setSdkFailed] = useState(false);

  useEffect(() => {
    if (!apiKey) return;
    let disposed = false;
    let map: any;
    let marker: any;
    let circle: any;

    loadGoogleMaps(apiKey)
      .then((google) => {
        if (disposed || !containerRef.current) return;
        const p = latestRef.current;
        const center = { lat: p.lat, lng: p.lng };

        map = new google.maps.Map(containerRef.current, {
          center,
          zoom: 16,
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
        });

        marker = new google.maps.Marker({
          position: center,
          map,
          draggable: !!p.onChange,
          title: "Titik penjemputan SampPick",
        });

        if (p.onChange) {
          marker.addListener("dragend", () => {
            const pos = marker.getPosition();
            if (pos) latestRef.current.onChange?.(pos.lat(), pos.lng());
          });
          map.addListener("click", (e: any) => {
            if (e.latLng) {
              latestRef.current.onChange?.(e.latLng.lat(), e.latLng.lng());
            }
          });
        }

        syncRef.current = () => {
          const point = latestRef.current;
          const pos = { lat: point.lat, lng: point.lng };
          marker?.setPosition(pos);
          map?.panTo(pos);

          if (circle) {
            circle.setMap(null);
            circle = undefined;
          }
          if (point.accuracy && point.accuracy > 0) {
            circle = new google.maps.Circle({
              strokeColor: "#2c7351",
              strokeOpacity: 0.7,
              strokeWeight: 1,
              fillColor: "#2c7351",
              fillOpacity: 0.14,
              map,
              center: pos,
              radius: point.accuracy,
              clickable: false,
            });
          }
        };

        syncRef.current();
      })
      .catch(() => {
        if (!disposed) setSdkFailed(true);
      });

    return () => {
      disposed = true;
      syncRef.current = undefined;
    };
  }, [apiKey]);

  useEffect(() => {
    syncRef.current?.();
  }, [lat, lng, accuracy]);

  const useEmbed = !apiKey || sdkFailed;
  const embedSrc = `https://maps.google.com/maps?q=${lat},${lng}&z=16&hl=id&output=embed`;
  const externalHref = `https://www.google.com/maps?q=${lat},${lng}`;

  return (
    <div className="map-wrap">
      {useEmbed ? (
        <iframe
          title="Peta Lokasi Penjemputan Google Maps"
          className="map google-map-frame"
          src={embedSrc}
          loading="lazy"
          referrerPolicy="no-referrer-when-downgrade"
        />
      ) : (
        <div ref={containerRef} className="map" />
      )}
      <div className="map-caption">
        <span className="map-caption-coords">
          <MapPin size={14} />
          {lat.toFixed(5)}, {lng.toFixed(5)}
          {accuracy
            ? ` · Akurasi GPS ±${Math.round(accuracy)} m`
            : onChange && !useEmbed
              ? " · Klik atau geser pin Google Maps"
              : " · Google Maps"}
        </span>
        <a
          className="map-external-link"
          href={externalHref}
          target="_blank"
          rel="noopener noreferrer"
        >
          Buka Google Maps <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}
