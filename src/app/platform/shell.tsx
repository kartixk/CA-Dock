"use client";

import { Activity, Building2, FileCheck2, Gift, Inbox, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";
import { api } from "@/lib/api";
import { useQueryClient } from "@tanstack/react-query";
import type { Owner } from "./console";
import { DemoRequests } from "./demo-requests";
import { Firms, type NewFirmStart } from "./firms";
import { Health } from "./health";
import { Referrals } from "./referrals";
import { Templates } from "./templates";

const SECTIONS = [
  { id: "firms", label: "Firms", icon: Building2 },
  { id: "demos", label: "Demo requests", icon: Inbox },
  { id: "referrals", label: "Referrals", icon: Gift },
  { id: "templates", label: "Templates", icon: FileCheck2 },
  { id: "health", label: "Health", icon: Activity },
] as const satisfies readonly { id: string; label: string; icon: LucideIcon }[];

type SectionId = (typeof SECTIONS)[number]["id"];

/** S40 layout: a left menu like the firm app, one section at a time. */
export function Shell({ owner, onSignedOut }: { owner: Owner; onSignedOut: () => void }) {
  const queries = useQueryClient();
  const [section, setSection] = useState<SectionId>("firms");
  const [start, setStart] = useState<NewFirmStart>();

  async function logout() {
    await api("/platform/auth/logout", "POST", undefined, {
      "X-CSRF-Token": owner.csrfToken,
    }).catch(() => null);
    queries.removeQueries({ queryKey: ["platform"] });
    queries.removeQueries({ queryKey: ["platform", "me"] });
    onSignedOut();
  }

  const current = SECTIONS.find((s) => s.id === section)!;

  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <nav
        aria-label="Platform"
        className="flex shrink-0 flex-col border-b border-grey-85 md:sticky md:top-0 md:h-screen md:w-[220px] md:border-r md:border-b-0"
      >
        <div className="border-b border-grey-85 px-3 py-2">
          <p className="font-semibold">CAdock</p>
          <p className="text-xs text-grey-50">Platform console</p>
        </div>
        <ul className="flex overflow-x-auto md:flex-col md:py-2">
          {SECTIONS.map(({ id, label, icon: Icon }) => {
            const active = id === section;
            return (
              <li key={id}>
                <button
                  type="button"
                  aria-current={active ? "page" : undefined}
                  onClick={() => setSection(id)}
                  className={cn(
                    "flex h-9 w-full items-center gap-2 border-b-2 border-transparent px-3 whitespace-nowrap hover:bg-grey-95 md:border-b-0 md:border-l-2",
                    active && "border-ink bg-grey-95 font-semibold",
                  )}
                >
                  <Icon size={16} strokeWidth={1.5} />
                  {label}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="mt-auto flex flex-col gap-2 border-t border-grey-85 p-3">
          <Badge className="self-start">Superadmin</Badge>
          <p className="font-mono text-xs break-all">{owner.email}</p>
          <Button variant="secondary" onClick={logout}>
            Log out
          </Button>
        </div>
      </nav>

      <main className="flex min-w-0 flex-1 flex-col gap-4 p-6">
        <h1 className="text-title">{current.label}</h1>
        {section === "firms" && (
          <Firms
            owner={owner}
            onSignedOut={onSignedOut}
            start={start}
            onStartDone={() => setStart(undefined)}
          />
        )}
        {section === "demos" && (
          <DemoRequests
            owner={owner}
            onCreateFirm={(r) => {
              setStart({
                name: r.firmName,
                adminName: r.name,
                adminEmail: r.email,
                requestId: r.id,
              });
              setSection("firms");
            }}
          />
        )}
        {section === "referrals" && <Referrals owner={owner} />}
        {section === "templates" && <Templates owner={owner} />}
        {section === "health" && <Health />}
      </main>
    </div>
  );
}
