import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import SampPick from "./samppick";

export const dynamic = "force-dynamic";

export default async function Home() {
  const user = await getAuthUser();
  if (user?.role === "operator") {
    redirect("/admin");
  }
  if (user?.role === "courier") {
    redirect("/kurir");
  }
  return <SampPick hasSession={Boolean(user)} />;
}
