import { redirect } from "next/navigation";
import { getAuthUser } from "@/lib/auth";
import { PortalLogin } from "@/components/portal-login";

export const dynamic = "force-dynamic";

export default async function CustomerLoginPage() {
  const user = await getAuthUser();
  if (user) {
    if (user.role === "operator") redirect("/admin");
    if (user.role === "courier") redirect("/kurir");
    redirect("/");
  }
  return <PortalLogin portal="customer" />;
}
