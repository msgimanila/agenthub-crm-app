import { updateContactAction } from "./actions";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { purchaseToLine } from "@/lib/contact-details";
import type { ContactRecord } from "@/lib/contacts";

const inputClass =
  "w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-500 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500";
const labelTextClass = "mb-1 block text-xs font-medium text-zinc-400";

export function EditContactForm({ contact: c }: { contact: ContactRecord }) {
  return (
    <form action={updateContactAction} className="grid gap-6">
      <input type="hidden" name="id" value={c.id} />

      <FormSection title="Profile">
        <Field name="first_name" label="First name" defaultValue={c.first_name} />
        <Field name="name" label="Full name *" defaultValue={c.name} required />
        <Field name="lead_score" label="Lead score (0–100)" type="number" min={0} max={100} defaultValue={c.lead_score} />
        <Field name="source" label="Source" placeholder="Trade fair, website form, referral" defaultValue={c.source} />
        <Field name="category" label="Category" placeholder="customer, lead, partner" defaultValue={c.category} />
        <Field name="tags" label="Tags" placeholder="vip, follow-up" defaultValue={c.tags.join(", ")} />
      </FormSection>

      <FormSection title="Contact">
        <Field name="email" label="Email" type="email" defaultValue={c.email} />
        <Field name="phone" label="Phone" type="tel" defaultValue={c.phone} />
        <Field name="whatsapp" label="WhatsApp" placeholder="+63 917 123 4567" defaultValue={c.whatsapp} />
        <Field name="telegram" label="Telegram" placeholder="@username" defaultValue={c.telegram} />
        <Field name="website" label="Website" placeholder="example.com" defaultValue={c.website} span={2} />
      </FormSection>

      <FormSection title="Work">
        <Field name="company" label="Company" defaultValue={c.company} />
        <Field name="job_title" label="Job title" defaultValue={c.job_title} />
      </FormSection>

      <FormSection title="Address">
        <Field name="street" label="Street address" defaultValue={c.street} span={2} />
        <Field name="city" label="City" defaultValue={c.city} />
        <Field name="region" label="Region or state" defaultValue={c.region} />
        <Field name="postal_code" label="Postal code" defaultValue={c.postal_code} />
        <Field name="country" label="Country" defaultValue={c.country} />
      </FormSection>

      <FormSection title="Social media">
        <Field name="social_linkedin" label="LinkedIn" placeholder="URL or username" defaultValue={c.social.linkedin} />
        <Field name="social_facebook" label="Facebook" placeholder="URL or username" defaultValue={c.social.facebook} />
        <Field name="social_instagram" label="Instagram" placeholder="URL or username" defaultValue={c.social.instagram} />
        <Field name="social_x" label="X" placeholder="URL or username" defaultValue={c.social.x} />
        <Field name="social_tiktok" label="TikTok" placeholder="URL or username" defaultValue={c.social.tiktok} />
      </FormSection>

      <FormSection title="Details">
        <TextArea name="summary" label="Short details" rows={2} maxLength={300} defaultValue={c.summary} span={2} />
        <TextArea name="notes" label="Notes" rows={4} defaultValue={c.notes} span={2} />
        <TextArea
          name="purchases"
          label="Purchases (one per line: date | item | amount)"
          rows={4}
          placeholder="2026-01-15 | Premium plan | 1500"
          defaultValue={c.purchases.map(purchaseToLine).join("\n")}
          span={2}
        />
      </FormSection>

      <div>
        <SubmitButton className="inline-flex items-center justify-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white transition hover:bg-indigo-500" pendingText="Saving…">Save changes</SubmitButton>
      </div>
    </form>
  );
}

function FormSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="grid gap-4 sm:grid-cols-2">
      <legend className="mb-1 text-sm font-semibold text-zinc-200">{title}</legend>
      {children}
    </fieldset>
  );
}

function Field({
  name,
  label,
  type = "text",
  defaultValue,
  placeholder,
  required,
  min,
  max,
  span = 1,
}: {
  name: string;
  label: string;
  type?: string;
  defaultValue: string | number | null | undefined;
  placeholder?: string;
  required?: boolean;
  min?: number;
  max?: number;
  span?: 1 | 2;
}) {
  return (
    <label className={span === 2 ? "sm:col-span-2" : undefined}>
      <span className={labelTextClass}>{label}</span>
      <input
        name={name}
        type={type}
        defaultValue={defaultValue ?? ""}
        placeholder={placeholder}
        required={required}
        min={min}
        max={max}
        className={inputClass}
      />
    </label>
  );
}

function TextArea({
  name,
  label,
  rows,
  maxLength,
  placeholder,
  defaultValue,
  span = 1,
}: {
  name: string;
  label: string;
  rows: number;
  maxLength?: number;
  placeholder?: string;
  defaultValue: string | null | undefined;
  span?: 1 | 2;
}) {
  return (
    <label className={span === 2 ? "sm:col-span-2" : undefined}>
      <span className={labelTextClass}>{label}</span>
      <textarea
        name={name}
        rows={rows}
        maxLength={maxLength}
        placeholder={placeholder}
        defaultValue={defaultValue ?? ""}
        className={inputClass}
      />
    </label>
  );
}
