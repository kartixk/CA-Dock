"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { AuthCard } from "@/components/auth/auth-card";
import { Button, buttonVariants } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { api, ApiError, messageOf } from "@/lib/api";

const BANDS = ["1-3", "4-10", "11-25", "25+"];
const text = (message: string) => z.string().trim().min(2, message).max(120);

const schema = z.object({
  name: text("Enter your full name"),
  firmName: text("Enter your firm's name"),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
  phone: z
    .string()
    .trim()
    .regex(/^[6-9]\d{9}$/, "Enter a 10-digit mobile number"),
  city: text("Enter your city"),
  staffBand: z.string().min(1, "Choose the number of staff"),
  message: z.string().trim().max(1000),
  website: z.string(),
});

const EMPTY = {
  name: "",
  firmName: "",
  email: "",
  phone: "",
  city: "",
  staffBand: "",
  message: "",
  website: "",
};

/** S02. */
export function DemoForm() {
  const [sent, setSent] = useState(false);
  const [failure, setFailure] = useState("");
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), defaultValues: EMPTY });

  const submit = handleSubmit(async (values) => {
    setFailure("");
    try {
      await api("/public/demo", "POST", { ...values, phone: `+91${values.phone}` });
      setSent(true);
    } catch (error) {
      const fields = error instanceof ApiError ? Object.entries(error.fields) : [];
      for (const [key, message] of fields) setError(key as keyof typeof EMPTY, { message });
      if (!fields.length) setFailure(messageOf(error));
    }
  });

  if (sent) {
    return (
      <AuthCard title="Request sent">
        <p role="status">Received. We will call you within one working day.</p>
        <Link href="/login" className={buttonVariants({ variant: "secondary" })}>
          Back to log in
        </Link>
      </AuthCard>
    );
  }

  const field = (
    key: "name" | "firmName" | "email" | "city",
    label: string,
    autoComplete: string,
  ) => (
    <Field label={label} error={errors[key]?.message}>
      {(c) => (
        <Input
          {...c}
          {...register(key)}
          type={key === "email" ? "email" : "text"}
          autoComplete={autoComplete}
        />
      )}
    </Field>
  );

  return (
    <AuthCard title="Sign up for a free demo">
      <form onSubmit={submit} noValidate className="flex flex-col gap-3">
        {field("name", "Full name", "name")}
        {field("firmName", "Firm name", "organization")}
        {field("email", "Email", "email")}
        <Field label="Phone" helper="+91 is added for you" error={errors.phone?.message}>
          {(c) => (
            <Input
              {...c}
              {...register("phone")}
              type="tel"
              inputMode="numeric"
              maxLength={10}
              autoComplete="tel-national"
              className="font-mono"
            />
          )}
        </Field>
        {field("city", "City", "address-level2")}
        <Field label="Number of staff" error={errors.staffBand?.message}>
          {(c) => (
            <Controller
              name="staffBand"
              control={control}
              render={({ field: f }) => (
                <Select
                  {...c}
                  value={f.value}
                  onValueChange={f.onChange}
                  placeholder="Choose"
                  options={BANDS.map((b) => ({ value: b, label: b }))}
                />
              )}
            />
          )}
        </Field>
        <Field label="Message (optional)" error={errors.message?.message}>
          {(c) => <Textarea {...c} {...register("message")} />}
        </Field>
        {/* A trap for bots: off screen and skipped by keyboard and screen readers. */}
        <input
          {...register("website")}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden
          className="absolute -left-[9999px]"
        />
        {failure && (
          <p role="alert" className="text-error">
            {failure}
          </p>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Sending..." : "Request demo"}
        </Button>
      </form>
      <p className="border-t border-grey-85 pt-3 text-xs text-grey-50">
        Already have an account?{" "}
        <Link href="/login" className="text-ink underline">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}
