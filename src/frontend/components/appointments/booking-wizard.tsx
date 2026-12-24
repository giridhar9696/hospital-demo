"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CalendarCheck2, CheckCircle2, CreditCard, Building2, Printer } from "lucide-react";
import type { Appointment, Department, Doctor, SessionUser } from "@/types";
import { formatDate, formatINR, formatTime12h, getTodayISO } from "@/lib/utils";
import { Button, buttonVariants } from "@/frontend/components/common/button";
import { BeamState } from "@/frontend/components/common/beam-state";
import { cn } from "@/lib/utils";

export function BookingWizard({
  departments,
  doctors,
  user,
  initialDepartmentId,
  initialDoctorId,
  initialDate,
  initialSlot,
}: {
  departments: Department[];
  doctors: Doctor[];
  user: SessionUser | null;
  initialDepartmentId?: string;
  initialDoctorId?: string;
  initialDate?: string;
  initialSlot?: string;
}) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [departmentId, setDepartmentId] = useState(initialDepartmentId || departments[0]?.id || "");
  const [doctorId, setDoctorId] = useState(initialDoctorId || "");
  const [date, setDate] = useState(() => {
    if (initialDate) return initialDate;
    const d = new Date();
    d.setDate(d.getDate() + 1);
    if (d.getDay() === 0) d.setDate(d.getDate() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [slots, setSlots] = useState<{ time: string; available: boolean }[]>([]);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState(initialSlot || "");

  const [patientName, setPatientName] = useState(user?.full_name || "");
  const [patientEmail, setPatientEmail] = useState(user?.email || "");
  const [patientPhone, setPatientPhone] = useState("");
  const [reason, setReason] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"online" | "pay_at_hospital">("online");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [confirmed, setConfirmed] = useState<Appointment | null>(null);

  const filteredDoctors = useMemo(
    () => doctors.filter((d) => !departmentId || d.department_id === departmentId),
    [doctors, departmentId]
  );

  useEffect(() => {
    if (!filteredDoctors.some((d) => d.id === doctorId)) {
      setDoctorId(filteredDoctors[0]?.id || "");
      setSelectedSlot("");
    }
  }, [filteredDoctors, doctorId]);

  const selectedDoctor = doctors.find((d) => d.id === doctorId);
  const selectedDept = departments.find((d) => d.id === departmentId);

  useEffect(() => {
    if (!doctorId || !date) {
      setSlots([]);
      return;
    }
    let cancelled = false;
    setLoadingSlots(true);
    fetch(`/api/slots?doctorId=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(date)}`)
      .then((r) => r.json())
      .then((data) => {
        if (cancelled) return;
        setSlots(data.slots || []);
      })
      .catch(() => {
        if (!cancelled) setSlots([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [doctorId, date]);

  async function handleConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedDoctor || !selectedSlot) return;
    setSubmitting(true);
    setError("");
    try {
      let razorpayOrderId: string | undefined;
      let razorpayPaymentId: string | undefined;

      if (paymentMethod === "online") {
        // 1. Create server-side order (real Razorpay test order if keys exist, else demo order)
        const orderRes = await fetch("/api/payments/create-order", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ amount: selectedDoctor.consultation_fee }),
        });
        const orderData = await orderRes.json();
        if (!orderRes.ok) {
          setError(orderData.error || "Could not initialize payment.");
          return;
        }
        razorpayOrderId = orderData.order_id;

        // 2. Server-side verification step
        const verifyRes = await fetch("/api/payments/verify", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ order_id: razorpayOrderId, demo: orderData.mode === "demo" }),
        });
        const verifyData = await verifyRes.json();
        if (!verifyRes.ok || !verifyData.verified) {
          setError(verifyData.error || "Payment verification failed.");
          return;
        }
        razorpayPaymentId = verifyData.payment_id;
      }

      const bookRes = await fetch("/api/appointments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          department_id: departmentId,
          doctor_id: doctorId,
          appointment_date: date,
          slot_time: selectedSlot,
          patient_name: patientName,
          patient_email: patientEmail,
          patient_phone: patientPhone,
          reason,
          payment_method: paymentMethod,
          razorpay_order_id: razorpayOrderId,
          razorpay_payment_id: razorpayPaymentId,
        }),
      });
      const bookData = await bookRes.json();
      if (!bookRes.ok) {
        setError(bookData.error || "Could not complete appointment booking.");
        return;
      }
      setConfirmed(bookData.appointment);
    } catch {
      setError("Network error while confirming booking.");
    } finally {
      setSubmitting(false);
    }
  }

  if (confirmed) {
    return (
      <div className="bg-white border border-hairline rounded-[4px] p-8 md:p-12 max-w-2xl mx-auto">
        <div className="flex items-center gap-3 mb-6">
          <CheckCircle2 className="w-8 h-8 text-teal" />
          <div>
            <p className="text-[12px] uppercase tracking-[0.12em] text-teal font-medium">Booking confirmed</p>
            <h2 className="font-display text-[28px] font-light text-navy leading-tight">
              Reference {confirmed.reference}
            </h2>
          </div>
        </div>
        <div className="border-y border-hairline py-6 grid grid-cols-1 sm:grid-cols-2 gap-4 text-[14.5px] mb-8">
          <div>
            <p className="text-ink-muted text-[12.5px]">Patient</p>
            <p className="font-medium text-navy">{confirmed.patient_name}</p>
          </div>
          <div>
            <p className="text-ink-muted text-[12.5px]">Department</p>
            <p className="font-medium text-navy">{confirmed.department_name}</p>
          </div>
          <div>
            <p className="text-ink-muted text-[12.5px]">Consultant</p>
            <p className="font-medium text-navy">{confirmed.doctor_name}</p>
          </div>
          <div>
            <p className="text-ink-muted text-[12.5px]">Date & time</p>
            <p className="font-medium text-navy">{formatDate(confirmed.appointment_date)} · {formatTime12h(confirmed.slot_time)}</p>
          </div>
          <div>
            <p className="text-ink-muted text-[12.5px]">Consultation fee</p>
            <p className="font-medium text-navy tabular-nums">{formatINR(confirmed.consultation_fee)}</p>
          </div>
          <div>
            <p className="text-ink-muted text-[12.5px]">Payment status</p>
            <p className="font-medium text-navy capitalize">{confirmed.payment_status.replace(/_/g, " ")}</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 no-print">
          <Link href="/patient/appointments" className={buttonVariants({ variant: "primary" })}>
            View in Patient Portal
          </Link>
          <Button variant="secondary" onClick={() => window.print()}>
            <Printer className="w-4 h-4" /> Print receipt
          </Button>
          <Link href="/" className={buttonVariants({ variant: "ghost" })}>
            Return home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
      <div className="lg:col-span-8">
      <BeamState active={submitting} size="pulse-inner" colorVariant="ocean" strength={0.68} borderRadius={6}>
      <div aria-busy={submitting} className="bg-white border border-hairline rounded-[6px] p-6 md:p-10">
        {/* Stepper */}
        <div className="flex items-center gap-6 border-b border-hairline pb-5 mb-8 text-[13.5px]">
          {[
            { num: 1, label: "Department & slot" },
            { num: 2, label: "Patient details" },
            { num: 3, label: "Review & confirm" },
          ].map((item) => (
            <div
              key={item.num}
              className={cn(
                "flex items-center gap-2 font-medium",
                step === item.num ? "text-navy" : step > item.num ? "text-teal" : "text-ink-muted"
              )}
            >
              <span
                className={cn(
                  "w-6 h-6 rounded-full text-[12px] inline-flex items-center justify-center border",
                  step === item.num
                    ? "bg-navy text-white border-navy"
                    : step > item.num
                    ? "bg-teal-tint text-teal border-teal/40"
                    : "border-hairline-strong"
                )}
              >
                {item.num}
              </span>
              <span className="hidden sm:inline">{item.label}</span>
            </div>
          ))}
        </div>

        {/* Step 1 */}
        {step === 1 && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="bk-dept">
                  Department
                </label>
                <select
                  id="bk-dept"
                  value={departmentId}
                  onChange={(e) => {
                    setDepartmentId(e.target.value);
                    setSelectedSlot("");
                  }}
                  className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[15px] bg-white"
                >
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>{d.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="bk-doc">
                  Doctor
                </label>
                <select
                  id="bk-doc"
                  value={doctorId}
                  onChange={(e) => {
                    setDoctorId(e.target.value);
                    setSelectedSlot("");
                  }}
                  className="w-full h-11 px-3 border border-hairline-strong rounded-[4px] text-[15px] bg-white"
                >
                  {filteredDoctors.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.full_name} ({formatINR(doc.consultation_fee)})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="bk-date">
                Preferred date
              </label>
              <input
                id="bk-date"
                type="date"
                min={getTodayISO()}
                value={date}
                onChange={(e) => {
                  setDate(e.target.value);
                  setSelectedSlot("");
                }}
                className="w-full sm:w-64 h-11 px-3 border border-hairline-strong rounded-[4px] text-[15px]"
              />
            </div>

            <div>
              <p className="text-[13px] font-medium text-ink-strong mb-3">
                Available time slots
              </p>
              {loadingSlots ? (
                <BeamState active size="line" colorVariant="ocean" strength={0.72} duration={2.1} borderRadius={6}>
                  <div className="bg-canvas border border-hairline rounded-[6px] p-5 text-[14px] text-navy flex items-center gap-2.5" role="status" aria-busy="true">
                    <span className="w-2 h-2 rounded-full bg-teal animate-pulse" aria-hidden="true" />
                    <span>Checking live consultant schedule…</span>
                  </div>
                </BeamState>
              ) : slots.length === 0 ? (
                <div className="bg-canvas border border-hairline rounded-[4px] p-4 text-[14px] text-ink-muted">
                  No regular OPD slots on this date (e.g., Sunday). Please select Monday – Saturday.
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 gap-2.5">
                  {slots.map((slot) => (
                    <button
                      key={slot.time}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setSelectedSlot(slot.time)}
                      className={cn(
                        "h-10 rounded-[4px] border text-[13.5px] font-medium tabular-nums transition-colors cursor-pointer",
                        !slot.available && "bg-canvas text-ink-muted/45 border-hairline line-through cursor-not-allowed",
                        slot.available && selectedSlot === slot.time && "bg-navy text-white border-navy",
                        slot.available && selectedSlot !== slot.time && "bg-white text-navy border-hairline-strong hover:border-navy"
                      )}
                    >
                      {formatTime12h(slot.time)}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="pt-4 flex justify-end">
              <Button
                type="button"
                disabled={!selectedDoctor || !selectedSlot}
                onClick={() => setStep(2)}
                size="lg"
              >
                Continue to details <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 2 */}
        {step === 2 && (
          <div className="space-y-5">
            {!user && (
              <div className="bg-teal-tint/60 border border-teal/20 rounded-[4px] px-4 py-3 text-[13.5px] text-navy flex flex-wrap items-center justify-between gap-2">
                <span>Already have a patient account? Sign in to prefill details and sync reports.</span>
                <Link href="/login" className="font-medium underline underline-offset-4">Patient login</Link>
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="bk-name">Patient full name</label>
                <input
                  id="bk-name"
                  type="text"
                  required
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  placeholder="Aarav Mehta"
                  className="w-full h-11 px-3.5 border border-hairline-strong rounded-[4px] text-[15px]"
                />
              </div>
              <div>
                <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="bk-phone">Mobile number</label>
                <input
                  id="bk-phone"
                  type="tel"
                  required
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value)}
                  placeholder="+91 98450 00000"
                  className="w-full h-11 px-3.5 border border-hairline-strong rounded-[4px] text-[15px]"
                />
              </div>
            </div>
            <div>
              <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="bk-email">Email address</label>
              <input
                id="bk-email"
                type="email"
                required
                value={patientEmail}
                onChange={(e) => setPatientEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full h-11 px-3.5 border border-hairline-strong rounded-[4px] text-[15px]"
              />
            </div>
            <div>
              <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="bk-reason">Reason for visit (optional)</label>
              <textarea
                id="bk-reason"
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Brief summary of symptoms or follow-up reason"
                className="w-full p-3.5 border border-hairline-strong rounded-[4px] text-[15px]"
              />
            </div>
            <div className="pt-4 flex items-center justify-between">
              <Button type="button" variant="ghost" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              <Button
                type="button"
                disabled={!patientName.trim() || !patientEmail.includes("@") || patientPhone.trim().length < 10}
                onClick={() => setStep(3)}
                size="lg"
              >
                Review booking <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}

        {/* Step 3 */}
        {step === 3 && selectedDoctor && (
          <form onSubmit={handleConfirm} className="space-y-6">
            <div>
              <h3 className="font-display text-[18px] font-medium text-navy mb-3">Choose payment method</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <button
                  type="button"
                  onClick={() => setPaymentMethod("online")}
                  className={cn(
                    "text-left p-5 border rounded-[4px] transition-colors cursor-pointer",
                    paymentMethod === "online" ? "border-navy bg-navy/[0.03]" : "border-hairline hover:border-hairline-strong"
                  )}
                >
                  <CreditCard className="w-5 h-5 text-teal mb-2.5" />
                  <p className="font-medium text-navy text-[15px]">Pay online (Razorpay test)</p>
                  <p className="text-[13px] text-ink-muted mt-1">Server-verified test order · instant confirmation</p>
                </button>
                <button
                  type="button"
                  onClick={() => setPaymentMethod("pay_at_hospital")}
                  className={cn(
                    "text-left p-5 border rounded-[4px] transition-colors cursor-pointer",
                    paymentMethod === "pay_at_hospital" ? "border-navy bg-navy/[0.03]" : "border-hairline hover:border-hairline-strong"
                  )}
                >
                  <Building2 className="w-5 h-5 text-teal mb-2.5" />
                  <p className="font-medium text-navy text-[15px]">Pay at hospital desk</p>
                  <p className="text-[13px] text-ink-muted mt-1">Reserve your slot now and pay before consultation</p>
                </button>
              </div>
            </div>

            <div className="bg-canvas border border-hairline rounded-[4px] p-4 text-[13.5px] text-ink leading-relaxed">
              <strong className="font-medium text-navy">Cancellation policy:</strong> Appointments may be cancelled from the Patient Portal prior to the consultation time, releasing the slot immediately.
            </div>

            {error && <p className="text-[14px] text-[#9E2A2B]">{error}</p>}

            <div className="pt-2 flex items-center justify-between">
              <Button type="button" variant="ghost" onClick={() => setStep(2)}>
                <ArrowLeft className="w-4 h-4" /> Back
              </Button>
              <Button type="submit" size="lg" disabled={submitting}>
                <CalendarCheck2 className="w-4 h-4" />
                {submitting
                  ? "Confirming..."
                  : paymentMethod === "online"
                  ? `Confirm & pay ${formatINR(selectedDoctor.consultation_fee)}`
                  : "Confirm appointment"}
              </Button>
            </div>
          </form>
        )}
      </div>
      </BeamState>
      </div>

      {/* Summary sidebar */}
      <aside className="lg:col-span-4 bg-white border border-hairline rounded-[4px] p-7 space-y-5 sticky top-[128px]">
        <h2 className="font-display text-[17px] font-medium text-navy pb-3 border-b border-hairline">
          Appointment summary
        </h2>
        <dl className="space-y-3.5 text-[14px]">
          <div className="flex justify-between gap-3">
            <dt className="text-ink-muted">Department</dt>
            <dd className="font-medium text-navy text-right">{selectedDept?.name || "—"}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-muted">Consultant</dt>
            <dd className="font-medium text-navy text-right">{selectedDoctor?.full_name || "—"}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-muted">Date</dt>
            <dd className="font-medium text-navy text-right">{date ? formatDate(date) : "—"}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-ink-muted">Time slot</dt>
            <dd className="font-medium text-navy text-right tabular-nums">
              {selectedSlot ? formatTime12h(selectedSlot) : "Select a slot"}
            </dd>
          </div>
        </dl>
        <div className="pt-4 border-t border-hairline flex items-baseline justify-between">
          <span className="text-[14px] text-ink-muted">Consultation fee</span>
          <span className="font-display text-[26px] font-medium text-navy tabular-nums">
            {selectedDoctor ? formatINR(selectedDoctor.consultation_fee) : "—"}
          </span>
        </div>
      </aside>
    </div>
  );
}
