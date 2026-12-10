import { z } from "zod";
const key = "samppick:booking-return";
const draftSchema = z.object({
  savedAt: z.number(),
  step: z.number().int().min(1).max(3),
  service: z.enum(["Reguler","Terjadwal"]), weights: z.record(z.number().finite()),
  address:z.string(), notes:z.string(), pickupDate:z.string(), slot:z.string(),
  lat:z.number().min(-90).max(90), lng:z.number().min(-180).max(180),
  accuracy:z.number().nullable(), pinConfirmed:z.boolean(), requestKey:z.string().uuid()
});
type Draft = Omit<z.infer<typeof draftSchema>,"savedAt">;
export function keepBooking(draft: Draft) {
  try { sessionStorage.setItem(key, JSON.stringify({...draft,savedAt:Date.now()})); }
  catch { /* Sign-in remains available when browser storage is disabled. */ }
}
export function takeBooking() {
  try {
    const raw = sessionStorage.getItem(key);
    sessionStorage.removeItem(key);
    if (!raw) return;
    const result = draftSchema.safeParse(JSON.parse(raw));
    if (result.success && Date.now() - result.data.savedAt <= 30 * 60 * 1000) return result.data;
  } catch { /* Closed or expired drafts start a fresh booking. */ }
}
