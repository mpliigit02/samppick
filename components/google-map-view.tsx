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

function calcDistanceMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function GoogleMapView({
  lat,
  lng,
  accuracy,
  courierLat,
  courierLng,
  courierLabel,
  onChange,
}: {
  lat: number;
  lng: number;
  accuracy?: number | null;
  courierLat?: number | null;
  courierLng?: number | null;
  courierLabel?: string;
  onChange?: (a: number, b: number) => void;
}) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";
  const containerRef = useRef<HTMLDivElement>(null);
  const latestRef = useRef({
    lat,
    lng,
    accuracy,
    courierLat,
    courierLng,
    courierLabel,
    onChange,
  });
  latestRef.current = {
    lat,
    lng,
    accuracy,
    courierLat,
    courierLng,
    courierLabel,
    onChange,
  };

  const syncRef = useRef<(() => void) | undefined>(undefined);
  const [sdkFailed, setSdkFailed] = useState(false);

  useEffect(() => {
    if (!apiKey) return;
    let disposed = false;
    let map: any;
    let marker: any;
    let courierMarker: any;
    let routeLine: any;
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

          if (point.courierLat != null && point.courierLng != null) {
            const cPos = { lat: point.courierLat, lng: point.courierLng };
            if (!courierMarker) {
              courierMarker = new google.maps.Marker({
                position: cPos,
                map,
                label: { text: "K", color: "#ffffff", fontWeight: "bold" },
                title: point.courierLabel || "Lokasi Kurir",
              });
            } else {
              courierMarker.setPosition(cPos);
              courierMarker.setMap(map);
            }
            if (!routeLine) {
              routeLine = new google.maps.Polyline({
                path: [cPos, pos],
                geodesic: true,
                strokeColor: "#2c7351",
                strokeOpacity: 0.85,
                strokeWeight: 4,
                map,
              });
            } else {
              routeLine.setPath([cPos, pos]);
              routeLine.setMap(map);
            }
            const bounds = new google.maps.LatLngBounds();
            bounds.extend(pos);
            bounds.extend(cPos);
            map?.fitBounds(bounds, 48);
          } else {
            courierMarker?.setMap(null);
            routeLine?.setMap(null);
            map?.panTo(pos);
          }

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
  }, [lat, lng, accuracy, courierLat, courierLng]);

  const useEmbed = !apiKey || sdkFailed;
  const hasCourier = courierLat != null && courierLng != null;
  const liveDistM = hasCourier
    ? Math.round(calcDistanceMeters(courierLat!, courierLng!, lat, lng))
    : null;
  const embedSrc = hasCourier
    ? `https://maps.google.com/maps?saddr=${courierLat},${courierLng}&daddr=${lat},${lng}&hl=id&output=embed`
    : `https://maps.google.com/maps?q=${lat},${lng}&z=16&hl=id&output=embed`;
  const externalHref = hasCourier
    ? `https://www.google.com/maps/dir/?api=1&origin=${courierLat},${courierLng}&destination=${lat},${lng}`
    : `https://www.google.com/maps?q=${lat},${lng}`;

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
          {hasCourier
            ? `Kurir (${courierLat!.toFixed(4)}, ${courierLng!.toFixed(4)}) → Tujuan (${lat.toFixed(4)}, ${lng.toFixed(4)}) · Jarak ±${liveDistM! >= 1000 ? `${(liveDistM! / 1000).toFixed(2)} km` : `${liveDistM} m`}`
            : `${lat.toFixed(5)}, ${lng.toFixed(5)}`}
          {!hasCourier &&
            (accuracy
              ? ` · Akurasi GPS ±${Math.round(accuracy)} m`
              : onChange && !useEmbed
                ? " · Klik atau geser pin Google Maps"
                : " · Google Maps")}
        </span>
        <a
          className="map-external-link"
          href={externalHref}
          target="_blank"
          rel="noopener noreferrer"
        >
          {hasCourier ? "Buka Rute Live" : "Buka Google Maps"} <ExternalLink size={12} />
        </a>
      </div>
    </div>
  );
}
