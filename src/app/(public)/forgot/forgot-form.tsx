"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthCard } from "@/components/auth/auth-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { api, messageOf } from "@/lib/api";
import { cn } from "@/lib/cn";

const schema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
});

export function ForgotForm() {
  const [sentTo, setSentTo] = useState<string>();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: "" } });

  const submit = handleSubmit(async ({ email }) => {
    try {
      await api("/auth/forgot", "POST", { email });
      setSentTo(email);
    } catch (error) {
      setError("email", { message: messageOf(error) });
    }
  });

  if (sentTo) {
    return (
      <AuthCard title="Check your email">
        <p>
          If <span className="font-mono">{sentTo}</span> is registered, a reset link has been sent.
          The link is valid for 1 hour.
        </p>
        <p className="text-xs text-grey-50">
          Nothing arrived? Look in spam, or wait a minute and ask again.
        </p>
        <Link href="/login" className={cn(buttonVariants({ variant: "secondary" }), "h-11")}>
          Back to log in
        </Link>
      </AuthCard>
    );
  }
  return (
    <AuthCard title="Forgot password">
      <p>Enter your work email. We will mail you a link to choose a new password.</p>
      <form onSubmit={submit} noValidate className="flex flex-col gap-4">
        <Field label="Work email" error={errors.email?.message}>
          {(control) => (
            <Input
              {...control}
              {...register("email")}
              type="email"
              autoComplete="email"
              autoFocus
            />
          )}
        </Field>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Sending..." : "Send reset link"}
        </Button>
      </form>
      <Link href="/login" className="underline">
        Back to log in
      </Link>
    </AuthCard>
  );
}
