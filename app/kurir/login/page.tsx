import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import { PortalLogin } from "@/components/portal-login";

export const dynamic = "force-dynamic";

export default async function CourierLoginPage() {
  const user = await getAuthUser();
  if (user && user.role === "courier") {
    redirect("/kurir");
  }
  return <PortalLogin portal="courier" />;
}
