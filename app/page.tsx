import { cookies } from "next/headers";
import { SESSION_COOKIE } from "@/lib/auth";
import SampPick from "./samppick";

export default async function Home() {
  const store = await cookies();
  const hasSession = store.has(SESSION_COOKIE);
  return <SampPick hasSession={hasSession} />;
}
