"use client";

import Link from "next/link";
import { Check } from "lucide-react";
import { useState } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { api } from "@/lib/api";
import { cn } from "@/lib/cn";
import { DetailsStep, TeamStep } from "./steps";

export type OnboardingData = {
  /** Saved step as the server numbers it: 2 (firm details) to 5 (services), 6 when finished. */
  step: number;
  name: string;
  registrationNumber: string;
  gstin: string;
  address: string;
  state: string;
  city: string;
  phone: string;
  emailDomain: string;
  services: string[];
};

// PRD S04 step 1 is the email check, which the login has already done. PRD step 3 (sending
// domain) and the services step are not offered yet. The screen counts only what the admin
// fills in, so the server's steps 2 and 4 show as 1 and 2. The server keeps its own numbering
// and its routes for the others, so saved progress still works. Finishing step 4 finishes
// onboarding (6).
const SHOWN: Record<number, number> = { 2: 1, 4: 2 };
const STEPS = [
  { title: "Firm details", note: "Registration, address and contact" },
  { title: "Invite team", note: "Managers and staff, optional" },
];
const TOTAL = STEPS.length;

const HEADINGS = ["Tell us about your firm", "Invite your team"];
const INTRO = [
  "These details are kept on your firm's record. You can change them later in Settings.",
  "Add the people who will work in CAdock. You can also skip this and invite them later.",
];

export function Wizard({ data }: { data: OnboardingData }) {
  // A firm saved at the domain (3) or services (5) step carries on with the team step.
  const [step, setStep] = useState(data.step === 3 || data.step === 5 ? 4 : data.step);
  // What was saved in this visit, so Back shows it again instead of the page's first load.
  const [saved, setSaved] = useState(data);
  const current = SHOWN[step] ?? TOTAL + 1;
  const finished = current > TOTAL;

  /** Saves the step; resolves with the addresses that could not be invited. */
  const save = (body: object) =>
    api<{ failed: string[] }>(`/onboarding/step/${step}`, "PATCH", body);
  const next = () => setStep((s) => (s === 2 ? 4 : 6));
  const back = step === 4 ? () => setStep(2) : undefined;
  const props = {
    data: saved,
    save,
    next,
    back,
    remember: (values: Partial<OnboardingData>) => setSaved((d) => ({ ...d, ...values })),
  };

  return (
    <main className="grid min-h-dvh grid-cols-1 grid-rows-[auto_1fr] lg:grid-cols-[320px_1fr] lg:grid-rows-1 xl:grid-cols-[380px_1fr]">
      <aside className="flex flex-col gap-8 bg-ink px-4 py-3 text-paper sm:px-6 lg:sticky lg:top-0 lg:h-dvh lg:justify-between lg:overflow-auto lg:p-8 xl:p-10">
        <div className="flex flex-col gap-8">
          <p className="flex items-center gap-2 text-lg font-semibold">
            <span className="flex size-7 items-center justify-center rounded border border-paper font-mono text-sm">
              C
            </span>
            CAdock
          </p>
          <div className="hidden flex-col gap-4 lg:flex">
            <h2 className="text-[22px] leading-tight font-semibold">Set up your firm</h2>
            <div className="flex flex-col gap-0.5 rounded border border-grey-50 px-3 py-2">
              <p className="text-xs text-grey-85">Firm</p>
              <p className="font-semibold break-words">{data.name}</p>
            </div>
          </div>
          <ol className="hidden flex-col lg:flex">
            {STEPS.map(({ title, note }, i) => {
              const n = i + 1;
              const state = finished || n < current ? "done" : n === current ? "now" : "todo";
              return (
                <li
                  key={title}
                  aria-current={state === "now" ? "step" : undefined}
                  className="relative flex gap-3 pb-6 last:pb-0"
                >
                  {n < TOTAL && (
                    <span
                      aria-hidden
                      className={cn(
                        "absolute top-6 bottom-0 left-[11px] w-px",
                        state === "done" ? "bg-paper" : "bg-grey-50",
                      )}
                    />
                  )}
                  <span
                    aria-hidden
                    className={cn(
                      "relative z-10 flex size-6 shrink-0 items-center justify-center rounded border font-mono text-xs",
                      state === "done" && "border-paper bg-paper text-ink",
                      state === "now" &&
                        "border-paper bg-ink text-paper outline-2 outline-offset-1 outline-paper",
                      state === "todo" && "border-grey-50 bg-ink text-grey-85",
                    )}
                  >
                    {state === "done" ? <Check size={14} strokeWidth={2} /> : n}
                  </span>
                  <span className="flex flex-col">
                    <span
                      className={cn(
                        "leading-6",
                        state === "now" ? "font-semibold" : state === "todo" && "text-grey-85",
                      )}
                    >
                      {title}
                    </span>
                    <span className="text-xs text-grey-85">{note}</span>
                  </span>
                </li>
              );
            })}
          </ol>
        </div>
        <p className="hidden text-xs text-grey-85 lg:block">
          Your email is already verified. You can close this page at any time and continue where you
          stopped.
        </p>
      </aside>

      <section className="flex flex-col">
        <header className="border-b border-grey-85 px-4 sm:px-6 lg:px-10">
          <div className="mx-auto flex h-14 w-full max-w-[800px] items-center justify-between gap-4">
            <p className="text-sm">
              {finished ? (
                "Setup complete"
              ) : (
                <>
                  Step <span className="font-mono">{current}</span> of{" "}
                  <span className="font-mono">{TOTAL}</span>
                  <span className="text-grey-50"> · {STEPS[current - 1]!.title}</span>
                </>
              )}
            </p>
            <Progress done={finished ? TOTAL : current} total={TOTAL} />
          </div>
        </header>

        <div className="flex flex-1 px-4 py-6 sm:px-6 lg:px-10 lg:py-8">
          {finished ? (
            <div className="mx-auto flex w-full max-w-[800px] flex-col items-start gap-4">
              <span className="flex size-8 items-center justify-center rounded border border-ink bg-ink text-paper">
                <Check size={16} strokeWidth={2} />
              </span>
              <h1 className="text-[28px] leading-tight font-semibold">Your firm is ready.</h1>
              <p className="text-grey-50">You can change any of these details later in Settings.</p>
              <Link href="/app" className={cn(buttonVariants(), "h-11")}>
                Go to dashboard
              </Link>
            </div>
          ) : (
            <div className="mx-auto flex w-full max-w-[800px] flex-col gap-5 [&_[role=combobox]]:h-10 [&_button[type=submit]]:h-10 [&_input]:h-10">
              <div className="flex flex-col gap-1">
                <h1 className="text-2xl leading-tight font-semibold sm:text-[28px]">
                  {HEADINGS[current - 1]}
                </h1>
                <p className="max-w-[560px] text-grey-50">{INTRO[current - 1]}</p>
              </div>
              {step === 2 && <DetailsStep key={step} {...props} />}
              {step === 4 && <TeamStep key={step} {...props} />}
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
