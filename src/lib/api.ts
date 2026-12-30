import type { Role } from "./roles";

const BASE = process.env.NEXT_PUBLIC_API_URL;

export type Profile = {
  user: { id: string; name: string; email: string; role: Role };
  firm: { id: string; name: string; onboarded: boolean };
  csrfToken: string;
};

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

export const messageOf = (error: unknown) =>
  error instanceof ApiError ? error.message : "Something went wrong. Try again.";

async function request<T>(
  path: string,
  method: string,
  body?: unknown,
  csrf?: string,
  extra?: Record<string, string>,
): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      credentials: "include",
      headers: {
        ...(body !== undefined && { "Content-Type": "application/json" }),
        ...(csrf && { "X-CSRF-Token": csrf }),
        ...extra,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "NETWORK", "Cannot reach the server. Check your connection.");
  }
  const json = await res.json().catch(() => null);
  if (!res.ok) {
    const error = json?.error;
    throw new ApiError(
      res.status,
      error?.code ?? "ERROR",
      error?.message ?? "Something went wrong.",
      error?.fields,
    );
  }
  return json as T;
}

export type Page<T> = { data: T[]; meta: { page: number; pageSize: number; total: number } };

/** The CSRF token of this session. Kept after the first read so a save is one request, not two. */
let csrfToken: string | undefined;
const readCsrf = async () =>
  (csrfToken ??= (await request<{ data: Profile }>("/auth/me", "GET")).data.csrfToken);

/** Browser calls. The platform console passes its own CSRF header. Signed-in changes carry the CSRF token; an ended session goes to login. */
async function send<T>(
  path: string,
  method: string,
  body?: unknown,
  headers?: Record<string, string>,
): Promise<T> {
  const signedOut = [
    "/auth/forgot",
    "/auth/login",
    "/auth/otp/",
    "/auth/reset/",
    "/invites/",
    "/public/",
    "/platform/",
  ].some((p) => path.startsWith(p));
  try {
    const changes = !signedOut && method !== "GET";
    try {
      return await request<T>(path, method, body, changes ? await readCsrf() : undefined, headers);
    } catch (error) {
      // The token may belong to an older session: read it again once and retry.
      if (!(changes && error instanceof ApiError && error.code === "CSRF")) throw error;
      csrfToken = undefined;
      return await request<T>(path, method, body, await readCsrf(), headers);
    }
  } catch (error) {
    if (!signedOut && error instanceof ApiError && error.status === 401) {
      window.location.assign("/login");
    }
    throw error;
  }
}

/** Sent by screens' own timers: such a call is not the person being at work (attendance). */
export const BACKGROUND = { "X-Background": "1" };

export const api = async <T>(
  path: string,
  method = "GET",
  body?: unknown,
  headers?: Record<string, string>,
) => (await send<{ data: T }>(path, method, body, headers)).data;

/** A paginated list, with its `meta`. */
export const apiList = <T>(path: string) => send<Page<T>>(path, "GET");

/** Query string from the values that are set. */
export function params(values: Record<string, string | number | undefined>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value !== undefined && value !== "" && value !== "all") search.set(key, String(value));
  }
  return `?${search}`;
}

export const downloadUrl = (path: string) => `${BASE}${path}`;
