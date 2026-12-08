"use client"

import { useState, useTransition } from "react"

import { saveSiteService, type SiteServiceActionState } from "@/app/dashboard/website/actions"
import { Choice, FieldError } from "@/components/choice"
import { Button, Field, Panel, Input, inputStyles } from "@/components/ui"
import type { ServiceStatus } from "@/lib/db/schema"
import type { SiteService } from "@/lib/db/site-schema"
import { statusLabels } from "@/lib/service-info"
import {
  SITE_DESCRIPTION_MAX,
  SITE_ICONS,
  SITE_TITLE_MAX,
  siteIconLabels,
  siteStatusHints,
  type SiteIcon,
} from "@/lib/site-service-info"

type Values = {
  title: string
  description: string
  icon: SiteIcon
  url: string
  status: ServiceStatus
  position: number
}

function initialValues(s: SiteService | null): Values {
  return {
    title: s?.title ?? "",
    description: s?.description ?? "",
    icon: (SITE_ICONS as readonly string[]).includes(s?.icon ?? "") ? (s!.icon as SiteIcon) : "link",
    url: s?.url ?? "",
    status: s?.status ?? "hidden",
    position: s?.position ?? 0,
  }
}

export function SiteServiceForm({ service, saved }: { service: SiteService | null; saved?: boolean }) {
  const [values, setValues] = useState(() => initialValues(service))
  const [state, setState] = useState<SiteServiceActionState>(saved ? { ok: true } : {})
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
        startTransition(async () => setState(await saveSiteService(service?.id ?? null, values)))
      }}
    >
      <Panel className="grid gap-5 lg:grid-cols-2">
        <Field label={`Title · ${values.title.length}/${SITE_TITLE_MAX}`}>
          <Input
            value={values.title}
            maxLength={SITE_TITLE_MAX}
            placeholder="e.g. Project C.L.E.A.R"
            onChange={(e) => set("title", e.target.value)}
          />
          <FieldError message={errors.title} />
        </Field>
        <Field label="Icon on the website">
          <select
            value={values.icon}
            onChange={(e) => set("icon", e.target.value as SiteIcon)}
            className={inputStyles}
          >
            {SITE_ICONS.map((icon) => (
              <option key={icon} value={icon}>
                {siteIconLabels[icon]}
              </option>
            ))}
          </select>
        </Field>
        <div className="lg:col-span-2">
          <Field label={`Description · ${values.description.length}/${SITE_DESCRIPTION_MAX}`}>
            <textarea
              value={values.description}
              maxLength={SITE_DESCRIPTION_MAX}
              rows={3}
              placeholder="One or two sentences under the title, e.g. what the tool does and who it's for."
              onChange={(e) => set("description", e.target.value)}
              className="rounded-[10px] border border-line-strong bg-sunken p-3 text-sm shadow-well outline-none placeholder:text-faint transition focus:border-navy/45 focus:bg-surface focus:shadow-focus"
            />
            <FieldError message={errors.description} />
          </Field>
        </div>
        <div className="lg:col-span-2">
          <Field label="Link">
            <Input
              value={values.url}
              placeholder="https://… or a page on the website, like /membership"
              onChange={(e) => set("url", e.target.value)}
            />
            <FieldError message={errors.url} />
          </Field>
        </div>
      </Panel>

      <Panel className="flex flex-col gap-5">
        <Choice
          label="Status"
          value={values.status}
          options={(["live", "paused", "hidden"] as const).map((s) => ({
            value: s,
            label: s === "paused" ? "Coming soon" : statusLabels[s],
            hint: siteStatusHints[s],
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
      </Panel>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : service ? "Save changes" : "Create service"}
        </Button>
        {state.error && <p className="text-sm text-red">{state.error}</p>}
        {state.ok && <p className="text-sm text-green">Saved. The website shows it within a minute.</p>}
      </div>
    </form>
  )
}
