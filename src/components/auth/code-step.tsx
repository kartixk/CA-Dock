"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/input";
import { ApiError, messageOf } from "@/lib/api";
import { cn } from "@/lib/cn";

const LENGTH = 6;
const WAIT_SECONDS = 30;

/** The 6-box code entry shared by S03 and S05. */
export function CodeStep({
  email,
  onVerify,
  onResend,
  onChangeEmail,
}: {
  email: string;
  onVerify: (code: string) => Promise<void>;
  onResend: () => Promise<unknown>;
  onChangeEmail?: () => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [locked, setLocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(WAIT_SECONDS);
  const boxes = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    boxes.current[0]?.focus();
  }, []);
  useEffect(() => {
    if (wait <= 0) return;
    const timer = setTimeout(() => setWait((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [wait]);

  const focus = (index: number) => boxes.current[Math.max(0, Math.min(index, LENGTH - 1))]?.focus();

  function type(index: number, value: string) {
    const digits = value.replace(/\D/g, "");
    if (!digits) return;
    const at = Math.min(index, code.length);
    setCode((code.slice(0, at) + digits + code.slice(at + digits.length)).slice(0, LENGTH));
    focus(at + digits.length);
  }

  function erase(index: number) {
    const at = code[index] ? index : code.length - 1;
    if (at < 0) return;
    setCode(code.slice(0, at) + code.slice(at + 1));
    focus(at);
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await onVerify(code);
    } catch (err) {
      setError(messageOf(err));
      setLocked(err instanceof ApiError && err.code === "CODE_LOCKED");
      setCode("");
      setBusy(false);
      focus(0);
    }
  }

  async function resend() {
    setError("");
    try {
      await onResend();
      setLocked(false);
      setCode("");
      setWait(WAIT_SECONDS);
      focus(0);
    } catch (err) {
      setError(messageOf(err));
    }
  }

  return (
    <form onSubmit={verify} className="flex flex-col gap-4">
      <div>
        <p>
          Sent to <span className="font-mono">{email}</span>
        </p>
        {onChangeEmail && (
          <Button variant="ghost" className="h-auto px-0 underline" onClick={onChangeEmail}>
            Change email
          </Button>
        )}
        <p className="text-xs text-grey-50">If this email is registered, a code has been sent.</p>
      </div>
      <div role="group" aria-label="6-digit code" className="flex gap-2">
        {Array.from({ length: LENGTH }, (_, i) => (
          <input
            key={i}
            ref={(el) => {
              boxes.current[i] = el;
            }}
            aria-label={`Digit ${i + 1}`}
            aria-invalid={error ? true : undefined}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            value={code[i] ?? ""}
            disabled={locked}
            onFocus={(e) => e.target.select()}
            onChange={(e) => type(i, e.target.value)}
            onPaste={(e) => {
              e.preventDefault();
              type(0, e.clipboardData.getData("text"));
            }}
            onKeyDown={(e) => {
              if (e.key !== "Backspace") return;
              e.preventDefault();
              erase(i);
            }}
            className={cn(controlClass, "h-11 w-11 text-center font-mono")}
          />
        ))}
      </div>
      {error && (
        <p role="alert" className="text-error">
          {error}
        </p>
      )}
      <Button type="submit" disabled={busy || locked || code.length < LENGTH}>
        {busy ? "Verifying..." : "Verify"}
      </Button>
      <Button variant="ghost" className="self-start px-0" disabled={wait > 0} onClick={resend}>
        {wait > 0 ? `Resend code in ${wait}s` : "Resend code"}
      </Button>
    </form>
  );
}
