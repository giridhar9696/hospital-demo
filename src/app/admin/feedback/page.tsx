import { getStore } from "@/backend/data/store";
import { FeedbackManager } from "@/frontend/components/admin/feedback-manager";

export default async function AdminFeedbackPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[28px] font-light text-navy">Feedback & Testimonials</h1>
        <p className="text-[14.5px] text-ink-muted">Moderate submitted patient reviews and control which entries appear publicly.</p>
      </div>
      <FeedbackManager initial={(await getStore()).feedback} />
    </div>
  );
}
