import { BeamLoadingPanel } from "@/frontend/components/common/beam-state";

export default function AdminLoading() {
  return (
    <BeamLoadingPanel
      label="Loading Operations Console…"
      sublabel="Synchronizing hospital schedules, payments, and analytics"
    />
  );
}
