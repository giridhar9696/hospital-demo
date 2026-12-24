import { BeamLoadingPanel } from "@/frontend/components/common/beam-state";

export default function PatientLoading() {
  return (
    <BeamLoadingPanel
      label="Opening Patient Portal…"
      sublabel="Retrieving your appointments, reports, and receipts"
    />
  );
}
