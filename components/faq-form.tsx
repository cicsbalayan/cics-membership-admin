"use client"

import { useState, useTransition } from "react"

import { deleteFaq, saveFaq, type FaqActionState } from "@/app/dashboard/faqs/actions"
import { Choice, FieldError } from "@/components/choice"
import { Button, Field, Panel, Input } from "@/components/ui"
import type { Faq } from "@/lib/db/faq-schema"
import {
  FAQ_ANSWER_MAX as ANSWER_MAX,
  FAQ_CATEGORY_MAX as CATEGORY_MAX,
  FAQ_QUESTION_MAX as QUESTION_MAX,
} from "@/lib/faq-info"

type Values = { question: string; answer: string; category: string; published: boolean; position: number }

export function FaqForm({
  faq,
  categories,
  saved,
}: {
  faq: Faq | null
  /** Categories already in use, offered as suggestions. */
  categories: string[]
  saved?: boolean
}) {
  const [values, setValues] = useState<Values>({
    question: faq?.question ?? "",
    answer: faq?.answer ?? "",
    category: faq?.category ?? "",
    published: faq?.published ?? true,
    position: faq?.position ?? 0,
  })
  const [state, setState] = useState<FaqActionState>(saved ? { ok: true } : {})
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
        startTransition(async () => setState(await saveFaq(faq?.id ?? null, values)))
      }}
    >
      <Panel className="flex flex-col gap-5">
        <Field label={`Question · ${values.question.length}/${QUESTION_MAX}`}>
          <Input
            value={values.question}
            maxLength={QUESTION_MAX}
            placeholder="e.g. How much is the membership fee?"
            onChange={(e) => set("question", e.target.value)}
          />
          <FieldError message={errors.question} />
        </Field>
        <Field label={`Answer · ${values.answer.length}/${ANSWER_MAX}`}>
          <textarea
            value={values.answer}
            maxLength={ANSWER_MAX}
            rows={6}
            placeholder="Keep it short and practical. Line breaks show in the app."
            onChange={(e) => set("answer", e.target.value)}
            className="rounded-[10px] border border-line-strong bg-sunken p-3 text-sm shadow-well outline-none placeholder:text-faint transition focus:border-navy/45 focus:bg-surface focus:shadow-focus"
          />
          <FieldError message={errors.answer} />
        </Field>
        <div className="grid gap-5 sm:grid-cols-[1fr_12rem]">
          <Field label="Category (optional)">
            <Input
              value={values.category}
              maxLength={CATEGORY_MAX}
              list="faq-categories"
              placeholder="e.g. Membership, Printing"
              onChange={(e) => set("category", e.target.value)}
            />
            <datalist id="faq-categories">
              {categories.map((c) => (
                <option key={c} value={c} />
              ))}
            </datalist>
          </Field>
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
        <Choice
          label="Visibility"
          value={values.published ? "published" : "draft"}
          options={[
            { value: "published", label: "Published", hint: "Shows on the app's Help & FAQs screen." },
            { value: "draft", label: "Draft", hint: "Saved here only. Students don't see it." },
          ]}
          onChange={(v) => set("published", v === "published")}
        />
      </Panel>

      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : faq ? "Save changes" : "Add question"}
        </Button>
        {faq && (
          <Button
            type="button"
            variant="danger"
            disabled={pending}
            onClick={() => {
              if (!confirm("Delete this question? To keep it, set it to Draft instead.")) return
              startTransition(async () => setState(await deleteFaq(faq.id)))
            }}
          >
            Delete
          </Button>
        )}
        {state.error && <p className="text-sm text-red">{state.error}</p>}
        {state.ok && <p className="text-sm text-green">Saved. The app shows it the next time students open FAQs.</p>}
      </div>
    </form>
  )
}
