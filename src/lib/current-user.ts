import "server-only";
import { cookies } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import type { Profile } from "./api";
import type { Role } from "./roles";

// The server cannot use the browser's relative API address, so production sets BACKEND_ORIGIN.
const API = process.env.BACKEND_ORIGIN
  ? `${process.env.BACKEND_ORIGIN.replace(/\/$/, "")}/api/v1`
  : process.env.NEXT_PUBLIC_API_URL;

const SESSION_COOKIE = "cadock_session";

export type CurrentUser = {
  userId: string;
  name: string;
  firmName: string;
  role: Role;
  onboarded: boolean;
};

/** Server-side GET on behalf of the signed-in browser. Null when there is no usable session. */
export async function serverGet<T>(path: string): Promise<T | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const res = await fetch(`${API}${path}`, {
    headers: { cookie: `${SESSION_COOKIE}=${token}` },
    cache: "no-store",
  });
  if (res.status === 401 || res.status === 403) return null;
  if (!res.ok) throw new Error(`API ${path} returned ${res.status}`);
  return (await res.json()).data as T;
}

export const getSession = cache(async (): Promise<CurrentUser | null> => {
  const profile = await serverGet<Profile>("/auth/me");
  if (!profile) return null;
  const { user, firm } = profile;
  return {
    userId: user.id,
    name: user.name,
    firmName: firm.name,
    role: user.role,
    onboarded: firm.onboarded,
  };
});

export async function getCurrentUser(): Promise<CurrentUser> {
  return (await getSession()) ?? redirect("/login");
}

export async function requireRole(...allowed: Role[]) {
  const user = await getCurrentUser();
  if (!allowed.includes(user.role)) notFound();
  return user;
}
