import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError } from "@/lib/api/errors";
import { getAuth } from "./auth";
import { can, isRole, type Permission, type Role } from "./permissions";

export interface CurrentUser {
  id: string;
  email: string;
  name: string;
  role: Role | null;
}

export async function getCurrentUser(requestHeaders: Headers): Promise<CurrentUser | null> {
  const result = await getAuth().api.getSession({ headers: requestHeaders });
  if (!result) return null;
  const { id, email, name, role } = result.user;
  return { id, email, name, role: isRole(role) ? role : null };
}

export async function requireUser(request: Request): Promise<CurrentUser> {
  const user = await getCurrentUser(request.headers);
  if (!user) throw new ApiError(401, "UNAUTHENTICATED", "Please sign in to continue.");
  return user;
}

export async function requirePermission(
  request: Request,
  permission: Permission,
): Promise<CurrentUser> {
  const user = await requireUser(request);
  if (!can(user.role, permission)) {
    throw new ApiError(403, "FORBIDDEN", "Your role does not allow this action.");
  }
  return user;
}

export async function getPageUser(): Promise<CurrentUser | null> {
  return getCurrentUser(await headers());
}

export async function requirePageUser(): Promise<CurrentUser> {
  const user = await getPageUser();
  if (!user) redirect("/login");
  return user;
}

/**
 * Page-level counterpart of requirePermission. Pages read the database
 * directly, so they must apply the same role check as the API: a signed-in
 * user whose role grants nothing (unknown or missing role) sees no data.
 */
export async function requirePagePermission(permission: Permission): Promise<CurrentUser> {
  const user = await requirePageUser();
  if (!can(user.role, permission)) redirect("/no-access");
  return user;
}
