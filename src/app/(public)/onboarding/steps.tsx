"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Controller, useFieldArray, useForm } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ApiError, messageOf } from "@/lib/api";
import { cn } from "@/lib/cn";
import { STATES } from "@/lib/states";
import { Section, StepForm } from "./parts";
import type { OnboardingData } from "./wizard";

type StepProps = {
  data: OnboardingData;
  save: (body: object) => Promise<{ failed: string[] }>;
  next: () => void;
  /** Set on every step after the first. */
  back?: () => void;
  /** Keeps what was just saved, so Back shows it. */
  remember: (values: Partial<OnboardingData>) => void;
};

const details = z.object({
  name: z.string().trim().min(2, "Enter the firm name"),
  registrationNumber: z.string().trim(),
  gstin: z.union([
    z.literal(""),
    z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Enter a 15-character GSTIN"),
  ]),
  address: z.string().trim().min(5, "Enter the address"),
  state: z.string().min(2, "Choose a state"),
  city: z.string().trim().min(2, "Enter the city"),
  phone: z
    .string()
    .trim()
    .regex(/^(\+91)?[6-9]\d{9}$/, "Enter a 10-digit mobile number"),
});

function Problem({ children }: { children?: string }) {
  if (!children) return null;
  return (
    <p role="alert" className="border-b border-grey-85 px-4 py-3 text-error sm:px-5">
      {children}
    </p>
  );
}

const Wide = ({ children }: { children: React.ReactNode }) => (
  <div className="sm:col-span-2">{children}</div>
);

export function DetailsStep({ data, save, next, remember }: StepProps) {
  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(details),
    defaultValues: {
      name: data.name,
      registrationNumber: data.registrationNumber,
      gstin: data.gstin,
      address: data.address,
      state: data.state,
      city: data.city,
      phone: data.phone,
    },
  });

  const submit = handleSubmit(async (values) => {
    try {
      await save(values);
      remember(values);
      next();
    } catch (error) {
      const fields = error instanceof ApiError ? Object.entries(error.fields) : [];
      for (const [field, message] of fields) setError(field as keyof typeof values, { message });
      setError("root", { message: messageOf(error) });
    }
  });

  return (
    <StepForm
      onSubmit={submit}
      actions={
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Next"}
        </Button>
      }
    >
      <Section title="Firm">
        <Wide>
          <Field label="Firm name" error={errors.name?.message}>
            {(c) => <Input {...c} {...register("name")} />}
          </Field>
        </Wide>
        <Field label="Registration number (optional)" error={errors.registrationNumber?.message}>
          {(c) => <Input {...c} {...register("registrationNumber")} className="font-mono" />}
        </Field>
        <Field label="GSTIN (optional)" error={errors.gstin?.message}>
          {(c) => <Input {...c} {...register("gstin")} className="font-mono uppercase" />}
        </Field>
      </Section>
      <Section title="Address and contact" className="md:grid-cols-3">
        <div className="sm:col-span-2 md:col-span-3">
          <Field label="Address" error={errors.address?.message}>
            {(c) => <Textarea {...c} {...register("address")} rows={2} className="min-h-16" />}
          </Field>
        </div>
        <Field label="State" error={errors.state?.message}>
          {(c) => (
            <Controller
              control={control}
              name="state"
              render={({ field }) => (
                <Select
                  {...c}
                  value={field.value}
                  onValueChange={field.onChange}
                  placeholder="Choose a state"
                  options={STATES.map((s) => ({ value: s, label: s }))}
                />
              )}
            />
          )}
        </Field>
        <Field label="City" error={errors.city?.message}>
          {(c) => <Input {...c} {...register("city")} />}
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          {(c) => <Input {...c} {...register("phone")} type="tel" className="font-mono" />}
        </Field>
      </Section>
      <Problem>{errors.root?.message}</Problem>
    </StepForm>
  );
}

const team = z.object({
  invites: z.array(
    z.object({
      name: z.string().trim().min(2, "Enter a name"),
      email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email")),
      role: z.enum(["MANAGER", "STAFF"]),
    }),
  ),
});

const blank = { name: "", email: "", role: "STAFF" as const };

export function TeamStep({ save, next, back }: StepProps) {
  const {
    register,
    control,
    handleSubmit,
    setError,
    getValues,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(team), defaultValues: { invites: [blank] } });
  const { fields, append, remove, replace } = useFieldArray({ control, name: "invites" });

  const submit = handleSubmit(async (values) => {
    try {
      const { failed } = await save(values);
      if (!failed.length) return next();
      // Keep only the rows that failed, so sending again does not repeat the others.
      replace(getValues("invites").filter((r) => failed.includes(r.email.trim().toLowerCase())));
      setError("root", {
        message: `Could not invite: ${failed.join(", ")}. Check the address, or skip.`,
      });
    } catch (error) {
      setError("root", { message: messageOf(error) });
    }
  });

  async function skip() {
    try {
      await save({ invites: [] });
      next();
    } catch (error) {
      setError("root", { message: messageOf(error) });
    }
  }

  return (
    <StepForm
      onSubmit={submit}
      actions={
        <>
          {back && (
            <Button variant="secondary" disabled={isSubmitting} onClick={back}>
              Back
            </Button>
          )}
          <Button variant="secondary" disabled={isSubmitting} onClick={skip}>
            Skip
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Sending..." : "Send invites"}
          </Button>
        </>
      }
    >
      <section className="flex flex-col gap-3 border-b border-grey-85 px-4 py-4 sm:px-5">
        <h2 className="text-label font-semibold tracking-wider uppercase">People</h2>
        {fields.map((row, i) => (
          // Only the first row shows its labels; the others keep them for screen readers.
          <fieldset
            key={row.id}
            className={cn(
              "grid items-start gap-2 sm:grid-cols-[1fr_1fr_130px_auto]",
              i > 0 && "[&_label]:sr-only",
            )}
          >
            <Field label="Name" error={errors.invites?.[i]?.name?.message}>
              {(c) => <Input {...c} {...register(`invites.${i}.name`)} />}
            </Field>
            <Field label="Email" error={errors.invites?.[i]?.email?.message}>
              {(c) => <Input {...c} {...register(`invites.${i}.email`)} type="email" />}
            </Field>
            <Field label="Role">
              {(c) => (
                <Controller
                  control={control}
                  name={`invites.${i}.role`}
                  render={({ field }) => (
                    <Select
                      {...c}
                      value={field.value}
                      onValueChange={field.onChange}
                      options={[
                        { value: "MANAGER", label: "Manager" },
                        { value: "STAFF", label: "Staff" },
                      ]}
                    />
                  )}
                />
              )}
            </Field>
            {fields.length > 1 && (
              <Button
                variant="ghost"
                aria-label={`Remove row ${i + 1}`}
                className={cn("underline", i === 0 ? "sm:mt-6" : "")}
                onClick={() => remove(i)}
              >
                Remove
              </Button>
            )}
          </fieldset>
        ))}
        <Button
          variant="secondary"
          className="mt-1 self-start"
          disabled={fields.length >= 20}
          onClick={() => append(blank)}
        >
          Add another
        </Button>
      </section>
      <Problem>{errors.root?.message}</Problem>
    </StepForm>
  );
}
