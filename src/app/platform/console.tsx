"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { CodeStep } from "@/components/auth/code-step";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { api, ApiError, messageOf } from "@/lib/api";
import { Shell } from "./shell";

export type Owner = { email: string; name: string; csrfToken: string };
type Second = { ticket: string; setup?: { secret: string; uri: string } };
/** With the authenticator step off, the email code alone logs in. */
type Verified = Second | Owner;

/** S40. Its own login: email code, then an authenticator app. */
export function Console() {
  const me = useQuery({
    queryKey: ["platform", "me"],
    queryFn: () => api<Owner>("/platform/auth/me"),
    retry: false,
  });
  const signedOut = me.error instanceof ApiError && me.error.status === 401;

  if (signedOut) return <Login onDone={() => void me.refetch()} />;
  if (me.error)
    return <ErrorState message={messageOf(me.error)} onRetry={() => void me.refetch()} />;
  if (!me.data) return <LoadingState />;
  return <Shell owner={me.data} onSignedOut={() => void me.refetch()} />;
}

function Login({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [second, setSecond] = useState<Second>();
  const [error, setError] = useState("");

  const requestCode = () => api("/platform/auth/otp/request", "POST", { email });

  async function start(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await requestCode();
      setSent(true);
    } catch (err) {
      setError(messageOf(err));
    }
  }

  if (second) {
    return <Authenticator second={second} onDone={onDone} onRestart={() => location.reload()} />;
  }
  if (sent) {
    return (
      <AuthCard title="Enter the code">
        <CodeStep
          email={email}
          onVerify={async (code) => {
            const next = await api<Verified>("/platform/auth/otp/verify", "POST", { email, code });
            if ("ticket" in next) setSecond(next);
            else onDone();
          }}
          onResend={requestCode}
          onChangeEmail={() => setSent(false)}
        />
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Platform console">
      <form onSubmit={start} noValidate className="flex flex-col gap-4">
        <Field label="Email" error={error || undefined}>
          {(c) => (
            <Input
              {...c}
              type="email"
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value.trim())}
            />
          )}
        </Field>
        <Button type="submit" disabled={!email}>
          Send code
        </Button>
      </form>
    </AuthCard>
  );
}

function Authenticator({
  second,
  onDone,
  onRestart,
}: {
  second: Second;
  onDone: () => void;
  onRestart: () => void;
}) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    try {
      await api("/platform/auth/totp", "POST", { ticket: second.ticket, code });
      onDone();
    } catch (err) {
      setCode("");
      setError(messageOf(err));
    }
  }

  return (
    <AuthCard title={second.setup ? "Set up your authenticator" : "Authenticator code"}>
      {second.setup && (
        <div className="flex flex-col gap-2">
          <p>
            In Google Authenticator or a similar app, choose to enter a setup key. Name it CAdock,
            paste this key and keep the type as time based.
          </p>
          <p className="font-mono break-all select-all">{second.setup.secret}</p>
          <p className="text-xs text-grey-50">The key is shown only until setup is finished.</p>
        </div>
      )}
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="6-digit code from the app" error={error || undefined}>
          {(c) => (
            <Input
              {...c}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              autoFocus
              className="w-40 font-mono tracking-widest"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
            />
          )}
        </Field>
        <Button type="submit" disabled={code.length !== 6}>
          Verify
        </Button>
        <Button variant="ghost" className="self-start px-0" onClick={onRestart}>
          Start again
        </Button>
      </form>
    </AuthCard>
  );
}
