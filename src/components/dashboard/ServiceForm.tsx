"use client";

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createServiceAction, updateServiceAction } from "@/actions/service";
import { Button, buttonVariants } from "@/components/ui/Button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import {
  getServiceLocationLabel,
  normalizeCurrency,
  SERVICE_LOCATION_TYPES,
  SUPPORTED_CURRENCIES,
} from "@/lib/sri-lanka";
import type { ServiceActionState } from "@/lib/validations/service";

export type ServiceInitialData = {
  id: string;
  title: string;
  description: string | null;
  durationInMinutes: number;
  price: number;
  currency: string;
  locationType: string;
  locationDetails: string | null;
  isActive: boolean;
};

type ServiceFormProps = {
  mode: "create" | "edit";
  defaultCurrency?: string;
  initialData?: ServiceInitialData;
};

const DURATION_PRESETS = [15, 30, 45, 60] as const;

const INITIAL_STATE: ServiceActionState = {
  success: false,
};

function formatInitialPriceInput(
  price: number | undefined,
  currency: string
): string {
  if (price === undefined) {
    return "0";
  }
  if (currency === "LKR" && price % 100 === 0) {
    return String(price / 100);
  }
  return (price / 100).toFixed(2);
}

export function ServiceForm({
  mode,
  defaultCurrency = "LKR",
  initialData,
}: ServiceFormProps) {
  const router = useRouter();

  const action =
    mode === "edit" && initialData
      ? updateServiceAction.bind(null, initialData.id)
      : createServiceAction;

  const [state, formAction, isPending] = useActionState(action, INITIAL_STATE);
  const [duration, setDuration] = useState<string>(
    String(initialData?.durationInMinutes ?? 30)
  );
  const [currency, setCurrency] = useState<string>(
    normalizeCurrency(initialData?.currency ?? defaultCurrency)
  );
  const [locationType, setLocationType] = useState<string>(
    initialData?.locationType ?? "IN_PERSON"
  );

  useEffect(() => {
    if (state.success) {
      router.push("/dashboard/services");
    }
  }, [state.success, router]);

  const initialCurrencyCode = normalizeCurrency(
    initialData?.currency ?? defaultCurrency
  );
  const defaultPriceValue = formatInitialPriceInput(
    initialData?.price,
    initialCurrencyCode
  );
  const currencyPrefix = currency === "USD" ? "$" : "Rs.";

  return (
    <form action={formAction} className="space-y-6" noValidate>
      {state.message && !state.success ? (
        <div
          role="alert"
          className="rounded-[10px] border border-danger-border bg-danger-soft px-4 py-3 text-sm font-medium text-danger"
        >
          {state.message}
        </div>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle>Basic Details</CardTitle>
          <CardDescription>
            Describe the session name and what clients can expect.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Input
            id="title"
            name="title"
            type="text"
            label="Service Title"
            defaultValue={initialData?.title ?? ""}
            required
            minLength={2}
            maxLength={100}
            placeholder="30-Min Consultation"
            error={state.fieldErrors?.title}
          />

          <Textarea
            id="description"
            name="description"
            label="Description"
            optional
            rows={3}
            defaultValue={initialData?.description ?? ""}
            maxLength={500}
            placeholder="Brief overview of what clients can expect during this session."
            error={state.fieldErrors?.description}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Duration &amp; Pricing</CardTitle>
          <CardDescription>
            Pick a session length preset, currency ({currency}), and fee.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-2.5">
            <label
              htmlFor="durationInMinutes"
              className="block text-sm font-medium text-heading"
            >
              Duration (minutes)
            </label>
            <div className="grid grid-cols-4 gap-2">
              {DURATION_PRESETS.map((preset) => {
                const selected = Number(duration) === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDuration(String(preset))}
                    aria-pressed={selected}
                    className={`min-h-[44px] rounded-[10px] border px-2 py-2 text-xs font-semibold transition-all duration-150 cursor-pointer ${
                      selected
                        ? "border-primary bg-primary text-primary-foreground shadow-xs"
                        : "border-border bg-surface-elevated text-heading hover:border-primary/40"
                    }`}
                  >
                    {preset}m
                  </button>
                );
              })}
            </div>
            <Input
              id="durationInMinutes"
              name="durationInMinutes"
              type="number"
              min={5}
              max={480}
              step={1}
              required
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              error={state.fieldErrors?.durationInMinutes}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <Select
              id="currency"
              name="currency"
              label="Currency"
              value={currency}
              onChange={(e) => setCurrency(e.target.value)}
              error={state.fieldErrors?.currency}
            >
              {SUPPORTED_CURRENCIES.map((code) => (
                <option key={code} value={code}>
                  {code === "LKR" ? "LKR (Rs.)" : "USD ($)"}
                </option>
              ))}
            </Select>

            <Input
              id="priceInDollars"
              name="priceInDollars"
              type="number"
              label={`Price (${currency})`}
              leadingAddon={currencyPrefix}
              step={currency === "LKR" ? "1" : "0.01"}
              min="0"
              max="1000000"
              required
              defaultValue={defaultPriceValue}
              hint="Enter 0 for a free consultation."
              error={state.fieldErrors?.priceInDollars}
            />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Session Location</CardTitle>
          <CardDescription>
            Let clients know where this appointment takes place.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <Select
            id="locationType"
            name="locationType"
            label="Location Mode"
            value={locationType}
            onChange={(e) => setLocationType(e.target.value)}
            error={state.fieldErrors?.locationType}
          >
            {SERVICE_LOCATION_TYPES.map((type) => (
              <option key={type} value={type}>
                {getServiceLocationLabel(type)}
              </option>
            ))}
          </Select>

          <Input
            id="locationDetails"
            name="locationDetails"
            type="text"
            label="Location Note / Meeting Info"
            optional
            maxLength={240}
            defaultValue={initialData?.locationDetails ?? ""}
            placeholder={
              locationType === "ONLINE"
                ? "Google Meet or Zoom link sent before session"
                : locationType === "CLIENT_LOCATION"
                  ? "Within Colombo 1–7 limits"
                  : "Main studio, Floor 2"
            }
            error={state.fieldErrors?.locationDetails}
          />
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-5">
          <input type="hidden" name="isActive" value="false" />
          <label className="flex min-h-[44px] cursor-pointer items-start gap-3">
            <input
              id="isActive"
              name="isActive"
              type="checkbox"
              value="true"
              defaultChecked={initialData?.isActive ?? true}
              className="mt-1 h-4 w-4 rounded border-border accent-primary focus:ring-primary"
            />
            <div>
              <span className="block text-sm font-semibold text-heading">
                Active and available for booking
              </span>
              <span className="mt-0.5 block text-xs text-muted">
                Inactive services remain saved here but are hidden from your
                public booking storefront.
              </span>
            </div>
          </label>
          {state.fieldErrors?.isActive ? (
            <p role="alert" className="mt-1.5 text-sm text-danger">
              {state.fieldErrors.isActive}
            </p>
          ) : null}
        </CardContent>
      </Card>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-end">
        <Link
          href="/dashboard/services"
          className={buttonVariants({ variant: "outline" })}
        >
          Cancel
        </Link>
        <Button type="submit" variant="primary" isLoading={isPending}>
          {isPending
            ? mode === "edit"
              ? "Saving..."
              : "Creating..."
            : mode === "edit"
              ? "Save Changes"
              : "Create Service"}
        </Button>
      </div>
    </form>
  );
}
