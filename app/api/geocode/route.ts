export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const url = new URL(req.url);
    const q = url.searchParams.get("q")?.trim();
    const latParam = url.searchParams.get("lat");
    const lngParam = url.searchParams.get("lng");
    const googleKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY || "";

    if (q) {
      if (q.length < 3) {
        return Response.json({ results: [] });
      }
      if (googleKey) {
        const res = await fetch(
          `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
            q,
          )}&region=id&language=id&key=${encodeURIComponent(googleKey)}`,
          { cache: "no-store" },
        );
        const data = await res.json();
        if (data.status === "OK" && Array.isArray(data.results)) {
          return Response.json({
            results: data.results.slice(0, 5).map((r: { formatted_address: string; geometry: { location: { lat: number; lng: number } } }) => ({
              label: r.formatted_address,
              lat: r.geometry.location.lat,
              lng: r.geometry.location.lng,
            })),
          });
        }
      }

      const nomRes = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&limit=5&countrycodes=id&q=${encodeURIComponent(
          q,
        )}`,
        {
          headers: {
            "User-Agent": "SampPick/1.0 (https://samppick.app)",
            "Accept-Language": "id",
          },
          cache: "no-store",
        },
      );
      const nomData = await nomRes.json();
      const results = Array.isArray(nomData)
        ? nomData.map((r: { display_name?: string; lat: string | number; lon: string | number }) => ({
            label: String(r.display_name || ""),
            lat: Number(r.lat),
            lng: Number(r.lon),
          }))
        : [];
      return Response.json({ results });
    }

    if (latParam && lngParam) {
      const lat = Number(latParam);
      const lng = Number(lngParam);
      if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
        return Response.json({ error: "Koordinat tidak valid." }, { status: 400 });
      }

      if (googleKey) {
        const res = await fetch(
          `https://maps.googleapis.com/maps/api/geocode/json?latlng=${lat},${lng}&language=id&key=${encodeURIComponent(
            googleKey,
          )}`,
          { cache: "no-store" },
        );
        const data = await res.json();
        if (data.status === "OK" && data.results?.[0]) {
          return Response.json({ address: data.results[0].formatted_address });
        }
      }

      const nomRes = await fetch(
        `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}`,
        {
          headers: {
            "User-Agent": "SampPick/1.0 (https://samppick.app)",
            "Accept-Language": "id",
          },
          cache: "no-store",
        },
      );
      const nomData = await nomRes.json();
      return Response.json({
        address: typeof nomData?.display_name === "string" ? nomData.display_name : "",
      });
    }

    return Response.json({ error: "Parameter q atau lat/lng diperlukan." }, { status: 400 });
  } catch (e) {
    console.error("Geocode error:", e);
    return Response.json({ error: "Gagal mencari alamat." }, { status: 500 });
  }
}
