"use client";

import { useActionState, useEffect, useRef } from "react";
import {
  addProjectPhotosAction, deleteAnnouncementAction, deleteFaqAction, deleteProjectAction, saveAnnouncementAction, saveContentAction, saveFaqAction,
  saveProjectAction, saveSeoPagesAction, saveSeoSettingsAction, updateProjectPhotoAction, type ContentState,
} from "@/actions/admin-content";
import type { ContentGroup } from "@/lib/content-defs";
import { Field, FormMessage, keepValuesSubmit } from "@/components/forms/Field";
import { CheckBox, SelectBox, TextArea } from "@/components/admin/FormKit";

const useForm = (fn: (p: ContentState, fd: FormData) => Promise<ContentState>) => useActionState<ContentState, FormData>(fn, null);

export function ContentForm({ group, values }: { group: ContentGroup; values: Record<string, string> }) {
  const [state, action, pending] = useForm(saveContentAction);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-6" noValidate>
      <input type="hidden" name="group" value={group.id} />
      {group.sections.map((s) => (
        <fieldset key={s.title} className="panel min-w-0 p-6">
          <legend className="sr-only">{s.title}</legend>
          <h2 className="text-2xl" aria-hidden="true">{s.title}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            {s.fields.map((f) => {
              const props = { id: `c-${f.key.replaceAll(".", "-")}`, name: f.key, label: f.label, defaultValue: values[f.key], error: e[f.key], maxLength: f.max, hint: f.hint };
              return f.long ? (
                <TextArea key={f.key} {...props} rows={f.rows} className={(f.rows ?? 3) > 2 ? "sm:col-span-2" : ""} />
              ) : (
                <Field key={f.key} {...props} />
              );
            })}
          </div>
        </fieldset>
      ))}
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : "Save and publish"}</button>
      {group.id !== "policies" && <p className="field-hint">Empty a box and save to bring back the standard text.</p>}
    </form>
  );
}

export function SeoPagesForm({ pages }: { pages: { id: string; label: string; path: string; title: string; description: string; standardTitle: string; standardDescription: string }[] }) {
  const [state, action, pending] = useForm(saveSeoPagesAction);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-6" noValidate>
      <ul className="divide-y divide-ivory-deep">
        {pages.map((p) => (
          <li key={p.id} className="grid gap-4 py-5 first:pt-0 lg:grid-cols-[9rem_1fr_1.4fr]">
            <div>
              <p className="font-semibold">{p.label}</p>
              <a href={p.path} target="_blank" className="break-all text-xs text-stone hover:text-forest hover:underline">{p.path}</a>
            </div>
            <Field name={`seo.${p.id}.title`} id={`seo-${p.id}-t`} label="Title" maxLength={70} defaultValue={p.title} placeholder={p.standardTitle} error={e[`seo.${p.id}.title`]} />
            <TextArea name={`seo.${p.id}.description`} id={`seo-${p.id}-d`} label="Description" rows={2} maxLength={170} defaultValue={p.description} placeholder={p.standardDescription} error={e[`seo.${p.id}.description`]} />
          </li>
        ))}
      </ul>
      <FormMessage state={state} />
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : "Save page titles"}</button>
    </form>
  );
}

export function SeoSettingsForm({ values }: { values: { allowIndexing: boolean; defaultMetaDescription: string; googleVerification: string } }) {
  const [state, action, pending] = useForm(saveSeoSettingsAction);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <CheckBox name="allowIndexing" label="Allow search engines to list this website" defaultChecked={values.allowIndexing} hint="Untick while you are testing. Remember to tick it when you open for business." />
      <TextArea name="defaultMetaDescription" label="Standard description" rows={2} maxLength={170} defaultValue={values.defaultMetaDescription} error={e.defaultMetaDescription} hint="Used for pages that have no description of their own" />
      <Field name="googleVerification" label="Google Search Console code" defaultValue={values.googleVerification} error={e.googleVerification} hint="Optional. Choose “HTML tag” in Search Console and paste it here. It is not a password." />
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : "Save search settings"}</button>
    </form>
  );
}

/** Clears an "add new" form once its entry has been saved. */
function useResetOnSuccess(state: ContentState, isNew: boolean) {
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && isNew) ref.current?.reset();
  }, [state, isNew]);
  return ref;
}

function DeleteButton({ id, what, action: fn }: { id: number; what: string; action: (p: ContentState, fd: FormData) => Promise<ContentState> }) {
  const [state, action, pending] = useForm(fn);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        if (!window.confirm(`Delete this ${what}? This can't be undone.`)) return ev.preventDefault();
        keepValuesSubmit(action)(ev);
      }}
      className="space-y-2"
    >
      <input type="hidden" name="id" value={id} />
      {!state?.ok && <FormMessage state={state} />}
      <button type="submit" disabled={pending} className="text-sm font-semibold text-red-800 hover:underline disabled:opacity-60">Delete {what}</button>
    </form>
  );
}

export function FaqForm({ faq }: { faq?: { id: number; question: string; answer: string; topic: string; sortOrder: number; isActive: boolean } }) {
  const [state, action, pending] = useForm(saveFaqAction);
  const e = state?.fieldErrors ?? {};
  const p = faq ? `faq${faq.id}` : "faqnew";
  const ref = useResetOnSuccess(state, !faq);
  return (
    <div className="space-y-4">
      <form ref={ref} action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4" noValidate>
        {faq && <input type="hidden" name="id" value={faq.id} />}
        <FormMessage state={state} />
        <Field name="question" id={`${p}-q`} label="Question" required maxLength={200} defaultValue={faq?.question} error={e.question} />
        <TextArea name="answer" id={`${p}-a`} label="Answer" required maxLength={2000} rows={4} defaultValue={faq?.answer} error={e.answer} />
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectBox name="topic" id={`${p}-t`} label="Show on" defaultValue={faq?.topic ?? "home"} options={[{ value: "home", label: "Home page" }, { value: "services", label: "Services page" }, { value: "contact", label: "Contact page" }]} />
          <Field name="sortOrder" id={`${p}-s`} label="Sort order" type="number" defaultValue={faq?.sortOrder ?? 0} error={e.sortOrder} />
        </div>
        <CheckBox name="isActive" id={`${p}-on`} label="Show on website" defaultChecked={faq?.isActive ?? true} />
        <button type="submit" disabled={pending} className="btn btn-primary btn-sm disabled:opacity-60">{faq ? "Save" : "Add question"}</button>
      </form>
      {faq && <DeleteButton id={faq.id} what="question" action={deleteFaqAction} />}
    </div>
  );
}

export function AnnouncementForm({ item }: { item?: { id: number; message: string; linkUrl: string; sortOrder: number; isActive: boolean } }) {
  const [state, action, pending] = useForm(saveAnnouncementAction);
  const e = state?.fieldErrors ?? {};
  const p = item ? `an${item.id}` : "annew";
  const ref = useResetOnSuccess(state, !item);
  return (
    <div className="space-y-4">
      <form ref={ref} action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4" noValidate>
        {item && <input type="hidden" name="id" value={item.id} />}
        <FormMessage state={state} />
        <Field name="message" id={`${p}-m`} label="Message" required maxLength={140} defaultValue={item?.message} error={e.message} />
        <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
          <Field name="linkUrl" id={`${p}-l`} label="Link (optional)" maxLength={300} defaultValue={item?.linkUrl} placeholder="/shop/carpets-rugs" error={e.linkUrl} />
          <Field name="sortOrder" id={`${p}-s`} label="Sort order" type="number" defaultValue={item?.sortOrder ?? 0} error={e.sortOrder} />
        </div>
        <CheckBox name="isActive" id={`${p}-on`} label="Show on website" defaultChecked={item?.isActive ?? true} />
        <button type="submit" disabled={pending} className="btn btn-primary btn-sm disabled:opacity-60">{item ? "Save" : "Add announcement"}</button>
      </form>
      {item && <DeleteButton id={item.id} what="announcement" action={deleteAnnouncementAction} />}
    </div>
  );
}

export function ProjectForm({ initial }: {
  initial: { id?: number; title: string; slug: string; category: string; location: string; completedOn: string; summary: string; description: string; sortOrder: number; isPublished: boolean };
}) {
  const [state, action, pending] = useForm(saveProjectAction);
  const e = state?.fieldErrors ?? {};
  return (
    <form action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4" noValidate>
      {initial.id && <input type="hidden" name="id" value={initial.id} />}
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="title" label="Title" required maxLength={120} defaultValue={initial.title} error={e.title} />
        <Field name="slug" label="Web address" maxLength={100} defaultValue={initial.slug} placeholder="Made from the title if empty" error={e.slug} />
        <Field name="category" label="Kind of work" maxLength={60} defaultValue={initial.category} placeholder="Flooring" error={e.category} />
        <Field name="location" label="Place" maxLength={80} defaultValue={initial.location} hint="Town or area only, never a customer's address" error={e.location} />
        <Field name="completedOn" label="Completed (year-month)" maxLength={7} defaultValue={initial.completedOn} placeholder="2026-11" error={e.completedOn} />
        <Field name="sortOrder" label="Sort order" type="number" defaultValue={initial.sortOrder} error={e.sortOrder} />
      </div>
      <TextArea name="summary" label="Short summary" rows={2} maxLength={300} defaultValue={initial.summary} error={e.summary} />
      <TextArea name="description" label="What was done" rows={6} maxLength={6000} defaultValue={initial.description} error={e.description} hint="Materials used, size of the job, how long it took. Use only facts." />
      <CheckBox name="isPublished" label="Published on the Projects page" defaultChecked={initial.isPublished} hint={initial.id ? undefined : "Save first, then add photos, then publish"} />
      <button type="submit" disabled={pending} className="btn btn-primary disabled:opacity-60">{pending ? "Saving…" : initial.id ? "Save" : "Create project"}</button>
    </form>
  );
}

const PHOTO_KINDS = [{ value: "photo", label: "Photo" }, { value: "before", label: "Before" }, { value: "after", label: "After" }];

export function ProjectPhotoAdd({ projectId }: { projectId: number }) {
  const [state, action, pending] = useForm(addProjectPhotosAction);
  const ref = useResetOnSuccess(state, true);
  return (
    <form ref={ref} action={action} onSubmit={keepValuesSubmit(action)} className="space-y-4" noValidate>
      <input type="hidden" name="projectId" value={projectId} />
      <FormMessage state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field name="photos" id="pp-files" label="Photos" type="file" multiple accept="image/jpeg,image/png,image/webp" hint="Up to 3 at a time. Large photos are made smaller. Location data is removed." />
        <SelectBox name="kind" id="pp-kind" label="These photos show" options={PHOTO_KINDS} />
      </div>
      <Field name="alt" id="pp-alt" label="Describe the photos" maxLength={200} placeholder="Oak vinyl floor in a living room" hint="Read out to blind visitors and used by search engines" />
      <CheckBox name="permission" id="pp-ok" label="This is our own work, and the customer agreed to these photos being published" />
      <button type="submit" disabled={pending} className="btn btn-outline btn-sm disabled:opacity-60">{pending ? "Uploading…" : "Add photos"}</button>
    </form>
  );
}

export function ProjectPhotoEdit({ photo }: { photo: { id: number; url: string; alt: string; kind: string; sortOrder: number } }) {
  const [state, action, pending] = useForm(updateProjectPhotoAction);
  return (
    <form
      action={action}
      onSubmit={(ev) => {
        const del = ((ev.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value === "delete";
        if (del && !window.confirm("Remove this photo?")) return ev.preventDefault();
        keepValuesSubmit(action)(ev);
      }}
      className="space-y-3 rounded-md border border-ivory-deep p-3"
    >
      <input type="hidden" name="id" value={photo.id} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={photo.url} alt={photo.alt} className="aspect-[4/3] w-full rounded object-cover" />
      <FormMessage state={state} />
      <Field name="alt" id={`ph${photo.id}-a`} label="Description" maxLength={200} defaultValue={photo.alt} />
      <div className="grid grid-cols-2 gap-3">
        <SelectBox name="kind" id={`ph${photo.id}-k`} label="Shows" options={PHOTO_KINDS} defaultValue={photo.kind} />
        <Field name="sortOrder" id={`ph${photo.id}-s`} label="Order" type="number" defaultValue={photo.sortOrder} />
      </div>
      <div className="flex items-center justify-between">
        <button type="submit" name="intent" value="save" disabled={pending} className="btn btn-outline btn-sm">Save</button>
        <button type="submit" name="intent" value="delete" disabled={pending} className="text-sm font-semibold text-red-800 hover:underline">Remove</button>
      </div>
    </form>
  );
}

export const DeleteProject = ({ id }: { id: number }) => <DeleteButton id={id} what="project" action={deleteProjectAction} />;
