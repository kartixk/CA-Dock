"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { AuthCard } from "@/components/auth/auth-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/input";
import { api, messageOf, type Profile } from "@/lib/api";
import { cn } from "@/lib/cn";
import { homeFor } from "@/lib/roles";

const schema = z.object({
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  password: z.string().min(1, "Enter your password"),
});

export function LoginForm() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: { email: "", password: "" } });

  const submit = handleSubmit(async (values) => {
    try {
      const { user, firm } = await api<Profile>("/auth/login", "POST", values);
      // Full load, so no screen keeps state from before signing in.
      window.location.assign(homeFor(user.role, firm.onboarded));
    } catch (error) {
      setError("password", { message: messageOf(error) });
    }
  });

  return (
    <AuthCard title="Log in to CAdock">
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
        <Field label="Password" error={errors.password?.message}>
          {(control) => (
            <Input
              {...control}
              {...register("password")}
              type="password"
              autoComplete="current-password"
            />
          )}
        </Field>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Logging in..." : "Log in"}
        </Button>
        <Link href="/forgot" className="self-start underline">
          Forgot password?
        </Link>
      </form>
      <div className="flex flex-col gap-2 border-t border-grey-85 pt-4">
        <p>New to CAdock?</p>
        <Link href="/demo" className={cn(buttonVariants({ variant: "secondary" }), "h-11")}>
          Sign up for a free demo
        </Link>
        <p className="text-xs text-grey-50">
          Joining your firm&apos;s team? Use the invite your admin sent you.
        </p>
      </div>
    </AuthCard>
  );
}
