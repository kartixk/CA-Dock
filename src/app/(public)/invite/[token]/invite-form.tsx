"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useCallback, useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthCard } from "@/components/auth/auth-card";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { ErrorState, LoadingState } from "@/components/ui/states";
import { api, ApiError, messageOf, type Profile } from "@/lib/api";
import { homeFor, ROLE_LABEL, type Role } from "@/lib/roles";

type Invite = { firmName: string; role: Role; email: string; name: string };

const schema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(100),
  phone: z
    .string()
    .trim()
    .regex(/^(\+91)?[6-9]\d{9}$/, "Enter a 10-digit mobile number"),
  password: z.string().min(8, "Use at least 8 characters").max(128, "Use at most 128 characters"),
});

export function InviteForm({ token }: { token: string }) {
  const path = `/invites/${encodeURIComponent(token)}`;
  const [invite, setInvite] = useState<Invite>();
  const [failure, setFailure] = useState<{ message: string; retry: boolean }>();
  const {
    register,
    handleSubmit,
    reset,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: "", phone: "", password: "" },
  });

  const load = useCallback(() => {
    api<Invite>(path)
      .then((data) => {
        setInvite(data);
        reset({ name: data.name, phone: "", password: "" });
      })
      .catch((error: unknown) =>
        setFailure({
          message: messageOf(error),
          retry: !(error instanceof ApiError && error.code === "INVITE_INVALID"),
        }),
      );
  }, [path, reset]);
  useEffect(() => load(), [load]);

  const submit = handleSubmit(async (values) => {
    try {
      const { user, firm } = await api<Profile>(`${path}/accept`, "POST", values);
      window.location.assign(homeFor(user.role, firm.onboarded));
    } catch (error) {
      setError("password", { message: messageOf(error) });
    }
  });

  function retry() {
    setFailure(undefined);
    load();
  }

  if (failure) {
    return (
      <AuthCard title="Invitation">
        <ErrorState message={failure.message} onRetry={failure.retry ? retry : undefined} />
      </AuthCard>
    );
  }
  if (!invite) {
    return (
      <AuthCard title="Invitation">
        <LoadingState rows={3} />
      </AuthCard>
    );
  }
  return (
    <AuthCard title={`Join ${invite.firmName}`}>
      <p>
        You are invited as {ROLE_LABEL[invite.role]}.{" "}
        <span className="font-mono">{invite.email}</span>
      </p>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Name" error={errors.name?.message}>
          {(control) => <Input {...control} {...register("name")} autoComplete="name" />}
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          {(control) => (
            <Input
              {...control}
              {...register("phone")}
              type="tel"
              autoComplete="tel"
              className="font-mono"
            />
          )}
        </Field>
        <Field label="Create a password" error={errors.password?.message}>
          {(control) => (
            <Input
              {...control}
              {...register("password")}
              type="password"
              autoComplete="new-password"
            />
          )}
        </Field>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Joining..." : "Join"}
        </Button>
      </form>
    </AuthCard>
  );
}
