import { BeamLoadingPanel } from "@/frontend/components/common/beam-state";

export default function PublicLoading() {
  return (
    <BeamLoadingPanel
      label="Loading Nivarana Hospital…"
      sublabel="Preparing departments, physicians, and live schedules"
    />
  );
}
