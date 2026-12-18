"use client";

import { useQuery } from "@tanstack/react-query";
import { createContext, useContext } from "react";
import { api, BACKGROUND, type Profile } from "./api";
import type { Role } from "./roles";

export type Me = { userId: string; name: string; firmName: string; role: Role; onboarded: boolean };

const MeContext = createContext<Me | null>(null);

const toMe = ({ user, firm }: Profile): Me => ({
  userId: user.id,
  name: user.name,
  firmName: firm.name,
  role: user.role,
  onboarded: firm.onboarded,
});

/**
 * The signed-in user. The server hands over the first copy with the page, so nothing waits for it;
 * after that it is re-read when the tab gets focus and every two minutes, so a changed name, role
 * or ended session shows up on its own. Server code still checks every request itself.
 */
export function MeProvider({ initial, children }: { initial: Me; children: React.ReactNode }) {
  const { data } = useQuery({
    queryKey: ["me"],
    queryFn: async () => toMe(await api<Profile>("/auth/me", "GET", undefined, BACKGROUND)),
    initialData: initial,
    staleTime: 20_000,
    refetchOnWindowFocus: true,
    refetchInterval: 120_000,
  });
  return <MeContext value={data}>{children}</MeContext>;
}

export function useMe(): Me {
  const me = useContext(MeContext);
  if (!me) throw new Error("useMe is used outside the signed-in app");
  return me;
}
