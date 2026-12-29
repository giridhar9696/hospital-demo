import { getSettings } from "@/backend/data/store";
import { ContentCmsForm } from "@/frontend/components/admin/content-cms-form";

export default async function AdminContentPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">Website Content Management</h1>
        <p className="text-[14.5px] text-ink-muted">Edit homepage headlines, about copy, contact numbers, and operating hours dynamically.</p>
      </div>
      <ContentCmsForm initial={await getSettings()} />
    </div>
  );
}
