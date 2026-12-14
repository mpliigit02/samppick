import { getAuthUser, type AuthUser } from "@/lib/auth";

export type Role = "customer" | "operator" | "courier";

type AuthResult =
  | { ok: true; user: AuthUser }
  | { ok: false; response: Response };

/**
 * Middleware otentikasi backend: memastikan request memiliki sesi login valid.
 */
export async function requireAuth(): Promise<AuthResult> {
  const user = await getAuthUser();
  if (!user) {
    return {
      ok: false,
      response: Response.json(
        { error: "Silakan masuk terlebih dahulu." },
        { status: 401 },
      ),
    };
  }
  return { ok: true, user };
}

/**
 * Middleware otorisasi berbasis peran (RBAC): memverifikasi role pengguna di sisi backend.
 */
export async function requireRole(allowedRoles: Role[]): Promise<AuthResult> {
  const auth = await requireAuth();
  if (!auth.ok) return auth;

  if (!allowedRoles.includes(auth.user.role)) {
    return {
      ok: false,
      response: Response.json(
        { error: "Akses ditolak. Fitur ini khusus untuk peran operator." },
        { status: 403 },
      ),
    };
  }
  return auth;
}

