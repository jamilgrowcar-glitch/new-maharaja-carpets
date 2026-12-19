"use client";

/** Small form parts shared by the Phase 6 admin screens (services, content, SEO). */

type Base = { name: string; label: string; error?: string; hint?: string; id?: string; className?: string };

const ids = (name: string, id?: string, hint?: string, error?: string) => {
  const fid = id ?? `f-${name}`;
  return { fid, describedBy: [hint ? `${fid}-hint` : "", error ? `${fid}-err` : ""].filter(Boolean).join(" ") || undefined };
};

function Notes({ fid, hint, error }: { fid: string; hint?: string; error?: string }) {
  return (
    <>
      {hint && <p id={`${fid}-hint`} className="field-hint">{hint}</p>}
      {error && <p id={`${fid}-err`} className="field-error">{error}</p>}
    </>
  );
}

export function TextArea({ name, label, error, hint, id, className = "", rows = 4, ...rest }: Base & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const { fid, describedBy } = ids(name, id, hint, error);
  return (
    <div className={className}>
      <label htmlFor={fid} className="field-label">{label}{rest.required && <span aria-hidden="true"> *</span>}</label>
      <textarea id={fid} name={name} rows={rows} className="input" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...rest} />
      <Notes fid={fid} hint={hint} error={error} />
    </div>
  );
}

export function SelectBox({
  name, label, error, hint, id, className = "", options, ...rest
}: Base & { options: { value: string | number; label: string }[] } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const { fid, describedBy } = ids(name, id, hint, error);
  return (
    <div className={className}>
      <label htmlFor={fid} className="field-label">{label}{rest.required && <span aria-hidden="true"> *</span>}</label>
      <select id={fid} name={name} className="input" aria-invalid={error ? true : undefined} aria-describedby={describedBy} {...rest}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <Notes fid={fid} hint={hint} error={error} />
    </div>
  );
}

export function CheckBox({ name, label, hint, defaultChecked, id }: { name: string; label: string; hint?: string; defaultChecked?: boolean; id?: string }) {
  const fid = id ?? `f-${name}`;
  return (
    <div>
      <label htmlFor={fid} className="flex items-center gap-2 text-sm">
        <input id={fid} type="checkbox" name={name} defaultChecked={defaultChecked} className="size-4 accent-forest" /> {label}
      </label>
      {hint && <p className="field-hint ml-6">{hint}</p>}
    </div>
  );
}

/** Title and description for search results, with the recommended lengths. */
export function SeoFields({ title, description, errors = {}, prefix = "seo", titleName = "seoTitle", descriptionName = "seoDescription" }: {
  title: string; description: string; errors?: Record<string, string>; prefix?: string; titleName?: string; descriptionName?: string;
}) {
  return (
    <fieldset className="grid min-w-0 gap-4 rounded-md border border-ivory-deep p-4 sm:grid-cols-2">
      <legend className="px-1 text-sm font-semibold text-forest-deep">Search engines (optional)</legend>
      <div>
        <label htmlFor={`${prefix}-t`} className="field-label">Page title in search results</label>
        <input id={`${prefix}-t`} name={titleName} defaultValue={title} maxLength={70} className="input" aria-invalid={errors[titleName] ? true : undefined} />
        <p className="field-hint">Up to about 60 characters. Empty = the page name.</p>
        {errors[titleName] && <p className="field-error">{errors[titleName]}</p>}
      </div>
      <div>
        <label htmlFor={`${prefix}-d`} className="field-label">Description in search results</label>
        <textarea id={`${prefix}-d`} name={descriptionName} defaultValue={description} maxLength={170} rows={3} className="input" aria-invalid={errors[descriptionName] ? true : undefined} />
        <p className="field-hint">Up to about 155 characters. Empty = the summary.</p>
        {errors[descriptionName] && <p className="field-error">{errors[descriptionName]}</p>}
      </div>
    </fieldset>
  );
}
