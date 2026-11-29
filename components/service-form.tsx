"use client"

import { useState, useTransition } from "react"

import { saveService, type ServiceActionState } from "@/app/dashboard/services/actions"
import { LinkFields } from "@/components/link-fields"
import { PricingFields, draftFrom, pricingFrom, type PricingDraft } from "@/components/pricing-fields"
import { Button, Field, Hud, Input, inputStyles } from "@/components/ui"
import type {
  Service,
  ServiceAudience,
  ServiceKind,
  ServiceLink,
  ServiceStatus,
} from "@/lib/db/schema"
import {
  SERVICE_DETAILS_MAX,
  SERVICE_ICONS,
  SERVICE_SUMMARY_MAX,
  SERVICE_TITLE_MAX,
  audienceLabels,
  iconLabels,
  kindHints,
  kindLabels,
  statusHints,
  statusLabels,
  type ServiceIcon,
} from "@/lib/service-info"
import { cn } from "@/lib/utils"

type Values = {
  title: string
  summary: string
  details: string
  icon: ServiceIcon
  kind: ServiceKind
  url: string
  pricing: PricingDraft | null
  links: ServiceLink[] | null
  audience: ServiceAudience
  status: ServiceStatus
  position: number
}

function initialValues(s: Service | null): Values {
  return {
    title: s?.title ?? "",
    summary: s?.summary ?? "",
    details: s?.details ?? "",
    icon: (SERVICE_ICONS as readonly string[]).includes(s?.icon ?? "")
      ? (s!.icon as ServiceIcon)
      : "spark",
    kind: s?.kind ?? "info",
    url: s?.url ?? "",
    pricing: draftFrom(s?.pricing ?? null),
    links: s?.links ?? null,
    audience: s?.audience ?? "members",
    status: s?.status ?? "hidden",
    position: s?.position ?? 0,
  }
}

export function ServiceForm({ service, saved }: { service: Service | null; saved?: boolean }) {
  const [values, setValues] = useState(() => initialValues(service))
  const [state, setState] = useState<ServiceActionState>(saved ? { ok: true } : {})
  const [pending, startTransition] = useTransition()
  const errors = state.fieldErrors ?? {}

  function set<K extends keyof Values>(key: K, value: Values[K]) {
    setValues((v) => ({ ...v, [key]: value }))
    if (state.ok) setState({})
  }

  return (
    <form
      className="flex flex-col gap-6"
      onSubmit={(e) => {
        e.preventDefault()
        const input = { ...values, pricing: pricingFrom(values.pricing) }
        startTransition(async () => setState(await saveService(service?.id ?? null, input)))
      }}
    >
      <Hud className="grid gap-5 lg:grid-cols-2">
        <Field label={`Title · ${values.title.length}/${SERVICE_TITLE_MAX}`}>
          <Input
            value={values.title}
            maxLength={SERVICE_TITLE_MAX}
            placeholder="e.g. Free printing"
            onChange={(e) => set("title", e.target.value)}
          />
          <FieldError message={errors.title} />
        </Field>
        <Field label="Icon in the app">
          <select
            value={values.icon}
            onChange={(e) => set("icon", e.target.value as ServiceIcon)}
            className={inputStyles}
          >
            {SERVICE_ICONS.map((icon) => (
              <option key={icon} value={icon}>
                {iconLabels[icon]}
              </option>
            ))}
          </select>
        </Field>
        <div className="lg:col-span-2">
          <Field label={`Summary · ${values.summary.length}/${SERVICE_SUMMARY_MAX}`}>
            <Input
              value={values.summary}
              maxLength={SERVICE_SUMMARY_MAX}
              placeholder="One line on the Services tab, e.g. 10 free pages a week at the council office."
              onChange={(e) => set("summary", e.target.value)}
            />
            <FieldError message={errors.summary} />
          </Field>
        </div>
        <div className="lg:col-span-2">
          <Field label={`Details · ${values.details.length}/${SERVICE_DETAILS_MAX}`}>
            <textarea
              value={values.details}
              maxLength={SERVICE_DETAILS_MAX}
              rows={5}
              placeholder="How it works, where to go, what to bring. Members-only details stay hidden from non-members."
              onChange={(e) => set("details", e.target.value)}
              className="rounded-md border border-line-strong bg-room/60 p-3 text-sm outline-none placeholder:text-muted/60 focus:border-cyan/70 focus:ring-2 focus:ring-cyan/20"
            />
            <FieldError message={errors.details} />
          </Field>
        </div>
      </Hud>

      <Hud className="flex flex-col gap-5">
        <Choice
          label="Type"
          value={values.kind}
          options={(["perk", "info", "link", "request"] as const).map((k) => ({
            value: k,
            label: kindLabels[k],
            hint: kindHints[k],
          }))}
          onChange={(k) => set("kind", k)}
        />
        {values.kind === "link" && (
          <Field label="Link">
            <Input
              type="url"
              value={values.url}
              placeholder="https://drive.google.com/…"
              onChange={(e) => set("url", e.target.value)}
            />
            <FieldError message={errors.url} />
          </Field>
        )}
        <Choice
          label="Who can use it"
          value={values.audience}
          options={(["members", "everyone"] as const).map((a) => ({
            value: a,
            label: audienceLabels[a],
            hint:
              a === "members"
                ? "Everyone sees it listed; only approved members can open it."
                : "Any signed-in student can use it.",
          }))}
          onChange={(a) => set("audience", a)}
        />
        <LinkFields value={values.links} error={errors.links} onChange={(l) => set("links", l)} />
        <PricingFields
          value={values.pricing}
          audience={values.audience}
          error={errors.pricing}
          onChange={(p) => set("pricing", p)}
        />
        <Choice
          label="Status"
          value={values.status}
          options={(["live", "paused", "hidden"] as const).map((s) => ({
            value: s,
            label: statusLabels[s],
            hint: statusHints[s],
          }))}
          onChange={(s) => set("status", s)}
        />
        <div className="max-w-48">
          <Field label="Position (lower shows first)">
            <Input
              type="number"
              min={0}
              max={99}
              value={values.position}
              onChange={(e) => set("position", Number(e.target.value) || 0)}
            />
          </Field>
        </div>
      </Hud>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : service ? "Save changes" : "Create service"}
        </Button>
        {state.error && <p className="text-sm text-rose">{state.error}</p>}
        {state.ok && <p className="text-sm text-mint">Saved. The app shows it on the next refresh.</p>}
      </div>
    </form>
  )
}

function Choice<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: { value: T; label: string; hint: string }[]
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="readout mb-2 text-[11px] text-muted">{label}</legend>
      <div
        className={cn(
          "grid gap-2",
          options.length === 4 ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-3"
        )}
      >
        {options.map((o) => {
          const on = o.value === value
          return (
            <label
              key={o.value}
              className={cn(
                "flex cursor-pointer flex-col gap-1 rounded-md border p-3 transition-colors",
                on ? "border-cyan/60 bg-cyan/10" : "border-line-strong hover:border-cyan/40"
              )}
            >
              <span className="flex items-center gap-2 text-sm font-semibold">
                <input
                  type="radio"
                  name={label}
                  className="accent-[var(--cyan)]"
                  checked={on}
                  onChange={() => onChange(o.value)}
                />
                {o.label}
              </span>
              <span className="text-xs text-muted">{o.hint}</span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}

function FieldError({ message }: { message?: string }) {
  return message ? <span className="text-xs text-rose">{message}</span> : null
}
