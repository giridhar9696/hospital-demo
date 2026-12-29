"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Appointment, AppointmentStatus } from "@/types";
import { formatDate, formatINR, formatTime12h } from "@/lib/utils";
import { StatusBadge } from "@/frontend/components/common/status-badge";

export function AppointmentsTable({ initial, allowDemoStatusChanges = false }: { initial: Appointment[]; allowDemoStatusChanges?: boolean }) {
  const router = useRouter();
  const [appointments, setAppointments] = useState<Appointment[]>(initial);
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    setAppointments(initial);
  }, [initial]);

  useEffect(() => {
    let active = true;
    fetch("/api/appointments", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && Array.isArray(data?.appointments)) {
          setAppointments(data.appointments);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const visible = appointments.filter((a) => {
    if (filter !== "all" && a.status !== filter) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        a.patient_name.toLowerCase().includes(q) ||
        a.doctor_name.toLowerCase().includes(q) ||
        a.reference.toLowerCase().includes(q)
      );
    }
    return true;
  });

  async function updateStatus(id: string, status: AppointmentStatus) {
    setBusyId(id);
    setError("");
    try {
      const res = await fetch(`/api/appointments/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        setAppointments((prev) =>
          prev.map((item) => (item.id === id ? { ...item, status } : item))
        );
        router.refresh();
      } else {
        const data = await res.json();
        setError(data.error || "Could not update appointment.");
      }
    } catch {
      setError("Could not update appointment. Please try again.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-4">
      {error && <p role="alert" className="text-red-700">{error}</p>}
      <div className="flex flex-wrap items-center gap-3">
        <input
          type="search"
          placeholder="Search patient, doctor, or reference…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="h-10 px-3.5 bg-white border border-hairline-strong rounded-[4px] text-[14px] w-full sm:w-80"
        />
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="h-10 px-3 bg-white border border-hairline-strong rounded-[4px] text-[14px]"
        >
          <option value="all">All statuses</option>
          <option value="pending">Pending</option>
          <option value="confirmed">Confirmed</option>
          <option value="completed">Completed</option>
          <option value="cancelled">Cancelled</option>
          <option value="rejected">Rejected</option>
          <option value="no_show">No show</option>
        </select>
      </div>

      <div className="bg-white border border-hairline rounded-[4px] overflow-x-auto">
        <table className="w-full text-left text-[13.5px]">
          <thead className="bg-canvas border-b border-hairline text-[12px] uppercase tracking-[0.06em] text-ink-muted">
            <tr>
              <th className="py-3 px-4 font-medium">Ref</th>
              <th className="py-3 px-4 font-medium">Patient</th>
              <th className="py-3 px-4 font-medium">Doctor / Dept</th>
              <th className="py-3 px-4 font-medium">Schedule</th>
              <th className="py-3 px-4 font-medium">Fee</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium">Update</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-hairline">
            {visible.map((a) => (
              <tr key={a.id}>
                <td className="py-3.5 px-4 font-medium text-navy whitespace-nowrap">{a.reference}</td>
                <td className="py-3.5 px-4">
                  <p className="font-medium text-ink-strong">{a.patient_name}</p>
                  <p className="text-[12px] text-ink-muted">{a.patient_phone}</p>
                </td>
                <td className="py-3.5 px-4">
                  <p>{a.doctor_name}</p>
                  <p className="text-[12px] text-ink-muted">{a.department_name}</p>
                </td>
                <td className="py-3.5 px-4 whitespace-nowrap">
                  {formatDate(a.appointment_date)} · {formatTime12h(a.slot_time)}
                </td>
                <td className="py-3.5 px-4 tabular-nums">{formatINR(a.consultation_fee)}</td>
                <td className="py-3.5 px-4"><StatusBadge status={a.status} /></td>
                <td className="py-3.5 px-4">
                  <select
                    disabled={busyId === a.id}
                    value={a.status}
                    onChange={(e) => updateStatus(a.id, e.target.value as AppointmentStatus)}
                    className="h-9 px-2.5 border border-hairline-strong rounded-[4px] text-[13px] bg-white"
                  >
                    {allowDemoStatusChanges ? ["pending","confirmed","completed","cancelled","rejected","no_show"].map((s) =>
                      <option key={s} value={s}>{s.replaceAll("_", " ")}</option>) : <>
                      <option value={a.status}>{a.status.replaceAll("_", " ")}</option>
                      {["pending","confirmed"].includes(a.status) && <option value="cancelled">Cancel</option>}
                    </>}
                  </select>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
