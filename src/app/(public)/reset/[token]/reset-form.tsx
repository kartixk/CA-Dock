"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthCard } from "@/components/auth/auth-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { api, ApiError, messageOf } from "@/lib/api";
import { cn } from "@/lib/cn";

type ResetLink = { email: string; name: string };

const schema = z
  .object({
    password: z.string().min(8, "Use at least 8 characters").max(128, "Use at most 128 characters"),
    again: z.string(),
  })
  .refine((v) => v.password === v.again, {
    path: ["again"],
    message: "The passwords do not match",
  });

export function ResetForm({ token }: { token: string }) {
  const path = `/auth/reset/${encodeURIComponent(token)}`;
  const [link, setLink] = useState<ResetLink>();
  const [failure, setFailure] = useState<{ message: string; retry: boolean }>();
  const [done, setDone] = useState(false);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { password: "", again: "" } });

  const load = useCallback(() => {
    api<ResetLink>(path)
      .then(setLink)
      .catch((error: unknown) =>
        setFailure({
          message: messageOf(error),
          retry: !(error instanceof ApiError && error.code === "RESET_INVALID"),
        }),
      );
  }, [path]);
  useEffect(() => load(), [load]);

  const submit = handleSubmit(async ({ password }) => {
    try {
      await api(path, "POST", { password });
      setDone(true);
    } catch (error) {
      setError("password", { message: messageOf(error) });
    }
  });

  if (failure) {
    return (
      <AuthCard title="Reset password">
        <ErrorState
          message={failure.message}
          onRetry={
            failure.retry
              ? () => {
                  setFailure(undefined);
                  load();
                }
              : undefined
          }
        />
      </AuthCard>
    );
  }
  if (!link) {
    return (
      <AuthCard title="Reset password">
        <LoadingState rows={3} />
      </AuthCard>
    );
  }
  if (done) {
    return (
      <AuthCard title="Password changed">
        <p>Your password has been changed. Log in with the new password.</p>
        <Link href="/login" className={cn(buttonVariants(), "h-11")}>
          Go to log in
        </Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Choose a new password">
      <p>
        Account <span className="font-mono">{link.email}</span>
      </p>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="New password" error={errors.password?.message}>
          {(control) => (
            <Input
              {...control}
              {...register("password")}
              type="password"
              autoComplete="new-password"
              autoFocus
            />
          )}
        </Field>
        <Field label="Repeat the password" error={errors.again?.message}>
          {(control) => (
            <Input
              {...control}
              {...register("again")}
              type="password"
              autoComplete="new-password"
            />
          )}
        </Field>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Save password"}
        </Button>
      </form>
    </AuthCard>
  );
}
