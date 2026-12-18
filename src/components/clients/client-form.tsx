"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { Controller, useForm, type UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/dialog";
import { Field, Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useToast } from "@/components/ui/toast";
import { api, ApiError, messageOf } from "@/lib/api";
import { STATES } from "@/lib/states";
import { CLIENT_TYPES, options, type ClientType, type Person } from "@/lib/work";

export type EditableClient = {
  id: string;
  name: string;
  type: ClientType;
  status: "ACTIVE" | "INACTIVE";
  pan: string | null;
  gstin: string;
  email: string;
  phone: string;
  address: string;
  state: string;
  notes: string;
  manager: { id: string } | null;
  contactPerson: string;
  altPhone: string;
  city: string;
  pincode: string;
  dateOfBirth: string;
  tan: string;
  cin: string;
  /** Masked, like XXXX XXXX 1234. */
  aadhaar: string | null;
};

/** S13. Without `client` it adds one; with it, it edits. PAN is left blank to keep the current one. */
export function ClientForm({
  client,
  open,
  onClose,
  onSaved,
}: {
  client?: EditableClient;
  open: boolean;
  onClose: () => void;
  onSaved?: (id: string, andProject: boolean) => void;
}) {
  return (
    <Modal
      trigger={<span />}
      title={client ? "Edit client" : "Add client"}
      open={open}
      onOpenChange={(next) => !next && onClose()}
    >
      <Form client={client} onClose={onClose} onSaved={onSaved} />
    </Modal>
  );
}

export type ClientValues = {
  name: string;
  type: ClientType;
  status: "ACTIVE" | "INACTIVE";
  pan: string;
  gstin: string;
  email: string;
  phone: string;
  address: string;
  state: string;
  notes: string;
  assignedManagerId: string;
  contactPerson: string;
  altPhone: string;
  city: string;
  pincode: string;
  dateOfBirth: string;
  tan: string;
  cin: string;
  aadhaar: string;
};

export const clientDefaults = (client?: EditableClient): ClientValues => ({
  name: client?.name ?? "",
  type: client?.type ?? "INDIVIDUAL",
  status: client?.status ?? "ACTIVE",
  pan: "",
  gstin: client?.gstin ?? "",
  email: client?.email ?? "",
  phone: client?.phone ?? "",
  address: client?.address ?? "",
  state: client?.state ?? "",
  notes: client?.notes ?? "",
  assignedManagerId: client?.manager?.id ?? "",
  contactPerson: client?.contactPerson ?? "",
  altPhone: client?.altPhone ?? "",
  city: client?.city ?? "",
  pincode: client?.pincode ?? "",
  dateOfBirth: client?.dateOfBirth ?? "",
  tan: client?.tan ?? "",
  cin: client?.cin ?? "",
  aadhaar: "",
});

/** Puts a server refusal on the field it names. Returns the id of a client that already has this PAN. */
export function showClientError(form: UseFormReturn<ClientValues>, error: unknown) {
  if (!(error instanceof ApiError)) {
    form.setError("root", { message: messageOf(error) });
    return "";
  }
  const { existingId: found, ...fields } = error.fields;
  for (const [field, message] of Object.entries(fields)) {
    form.setError(field as keyof ClientValues, { message });
  }
  form.setError("root", { message: error.message });
  return found ?? "";
}

/** The client's details as form fields. Used when adding or editing a client and when a project needs a new one. */
export function ClientFields({
  form,
  client,
  withNotes = true,
  withManager = true,
}: {
  form: UseFormReturn<ClientValues>;
  client?: EditableClient;
  withNotes?: boolean;
  /** The new project form has its own manager, which it also gives to a new client. */
  withManager?: boolean;
}) {
  const {
    register,
    control,
    formState: { errors },
  } = form;
  const type = form.watch("type");
  const person = type === "INDIVIDUAL" || type === "PROPRIETOR";
  const people = useQuery({
    queryKey: ["people"],
    queryFn: () => api<Person[]>("/users/options"),
  });

  const select = (
    name: "type" | "status" | "state" | "assignedManagerId",
    label: string,
    choices: { value: string; label: string }[],
  ) => (
    <Field label={label} error={errors[name]?.message}>
      {(c) => (
        <Controller
          control={control}
          name={name}
          render={({ field }) => (
            <Select
              {...c}
              // The menu cannot hold an empty value, so "none" stands for it.
              value={field.value || "none"}
              onValueChange={(v) => field.onChange(v === "none" ? "" : v)}
              options={choices}
            />
          )}
        />
      )}
    </Field>
  );
  const none = { value: "none", label: "None" };
  const group =
    "border-t border-grey-85 pt-3 text-label font-semibold tracking-wider text-grey-50 uppercase";
  const grid = "grid grid-cols-2 gap-3 max-sm:grid-cols-1";

  return (
    <>
      <p className="text-label font-semibold tracking-wider text-grey-50 uppercase">Identity</p>
      <div className={grid}>
        <Field label="Name" error={errors.name?.message}>
          {(c) => <Input {...c} {...register("name")} />}
        </Field>
        {select("type", "Client type", options(CLIENT_TYPES))}
        <Field
          label="PAN"
          error={errors.pan?.message}
          helper={client?.pan ? `Current ${client.pan}. Leave blank to keep it.` : undefined}
        >
          {(c) => <Input {...c} {...register("pan")} className="font-mono uppercase" />}
        </Field>
        <Field label="GSTIN (optional)" error={errors.gstin?.message}>
          {(c) => <Input {...c} {...register("gstin")} className="font-mono uppercase" />}
        </Field>
        <Field label="TAN (optional)" error={errors.tan?.message}>
          {(c) => <Input {...c} {...register("tan")} className="font-mono uppercase" />}
        </Field>
        {person ? (
          <Field
            label="Aadhaar number (optional)"
            error={errors.aadhaar?.message}
            helper={
              client?.aadhaar
                ? `Current ${client.aadhaar}. Leave blank to keep it.`
                : "12 digits. Stored encrypted."
            }
          >
            {(c) => (
              <Input
                {...c}
                {...register("aadhaar")}
                inputMode="numeric"
                maxLength={14}
                className="font-mono"
              />
            )}
          </Field>
        ) : type === "COMPANY" ? (
          <Field label="CIN (optional)" error={errors.cin?.message}>
            {(c) => <Input {...c} {...register("cin")} className="font-mono uppercase" />}
          </Field>
        ) : (
          <div />
        )}
        <Field
          label={person ? "Date of birth" : "Date of incorporation"}
          error={errors.dateOfBirth?.message}
        >
          {(c) => <Input {...c} {...register("dateOfBirth")} type="date" className="font-mono" />}
        </Field>
        {client &&
          select("status", "Status", [
            { value: "ACTIVE", label: "Active" },
            { value: "INACTIVE", label: "Inactive" },
          ])}
      </div>

      <p className={group}>Contact</p>
      <div className={grid}>
        <Field label="Email" error={errors.email?.message}>
          {(c) => <Input {...c} {...register("email")} type="email" />}
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          {(c) => <Input {...c} {...register("phone")} type="tel" className="font-mono" />}
        </Field>
        <Field label="Contact person" error={errors.contactPerson?.message}>
          {(c) => <Input {...c} {...register("contactPerson")} />}
        </Field>
        <Field label="Alternate phone" error={errors.altPhone?.message}>
          {(c) => <Input {...c} {...register("altPhone")} type="tel" className="font-mono" />}
        </Field>
      </div>

      <p className={group}>Address</p>
      <Field label="Address" error={errors.address?.message}>
        {(c) => <Textarea {...c} {...register("address")} rows={2} className="min-h-16" />}
      </Field>
      <div className="grid grid-cols-3 gap-3 max-sm:grid-cols-1">
        <Field label="City" error={errors.city?.message}>
          {(c) => <Input {...c} {...register("city")} />}
        </Field>
        <Field label="PIN code" error={errors.pincode?.message}>
          {(c) => (
            <Input
              {...c}
              {...register("pincode")}
              inputMode="numeric"
              maxLength={6}
              className="font-mono"
            />
          )}
        </Field>
        {select("state", "State", [none, ...STATES.map((s) => ({ value: s, label: s }))])}
      </div>

      {(withManager || withNotes) && <p className={group}>Other</p>}
      {withManager &&
        select("assignedManagerId", "Assigned manager", [
          none,
          ...(people.data ?? [])
            .filter((p) => p.role !== "STAFF")
            .map((p) => ({ value: p.id, label: p.name })),
        ])}
      {withNotes && (
        <Field label="Notes" error={errors.notes?.message}>
          {(c) => <Textarea {...c} {...register("notes")} />}
        </Field>
      )}
    </>
  );
}

function Form({
  client,
  onClose,
  onSaved,
}: {
  client?: EditableClient;
  onClose: () => void;
  onSaved?: (id: string, andProject: boolean) => void;
}) {
  const toast = useToast();
  const queries = useQueryClient();
  const [existingId, setExistingId] = useState("");
  const form = useForm<ClientValues>({ defaultValues: clientDefaults(client) });
  const {
    handleSubmit,
    formState: { errors, isSubmitting },
  } = form;

  const save = (andProject: boolean) =>
    handleSubmit(async ({ status, pan, aadhaar, ...values }) => {
      setExistingId("");
      try {
        let id = client?.id ?? "";
        if (client) {
          await api(`/clients/${id}`, "PATCH", {
            ...values,
            status,
            ...(pan && { pan }),
            ...(aadhaar && { aadhaar }),
          });
        } else {
          ({ id } = await api<{ id: string }>("/clients", "POST", { ...values, pan, aadhaar }));
        }
        await queries.invalidateQueries();
        toast(client ? "Client saved" : "Client added");
        onClose();
        onSaved?.(id, andProject);
      } catch (error) {
        setExistingId(showClientError(form, error));
      }
    });

  return (
    <form onSubmit={save(false)} noValidate className="flex flex-col gap-4">
      <ClientFields form={form} client={client} />
      {errors.root && (
        <p role="alert" className="text-error">
          {errors.root.message}{" "}
          {existingId && (
            <Link href={`/app/clients/${existingId}`} className="underline" onClick={onClose}>
              Open that client
            </Link>
          )}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {!client && (
          <Button variant="secondary" disabled={isSubmitting} onClick={save(true)}>
            Save and add project
          </Button>
        )}
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Saving..." : "Save"}
        </Button>
      </div>
    </form>
  );
}
