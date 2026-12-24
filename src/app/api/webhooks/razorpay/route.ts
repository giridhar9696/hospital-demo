import { NextRequest, NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/backend/payments/razorpay";
import { mutateStore, appendAuditLog } from "@/backend/data/store";

export async function POST(req: NextRequest) {
  const signature = req.headers.get("x-razorpay-signature") || "";
  const rawBody = await req.text();

  if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody);
    const event = payload.event as string;
    const entity = payload.payload?.payment?.entity;

    if (entity?.order_id) {
      mutateStore((store) => {
        const pay = store.payments.find((p) => p.razorpay_order_id === entity.order_id);
        if (pay && event === "payment.captured") {
          pay.status = "paid";
          pay.razorpay_payment_id = entity.id;
          pay.paid_at = new Date().toISOString();
          const apt = store.appointments.find((a) => a.id === pay.reference_id);
          if (apt) {
            apt.payment_status = "paid";
            apt.status = "confirmed";
          }
          appendAuditLog(store, "Razorpay Webhook", "hospital_admin", "payment.captured verified", "payments", pay.transaction_ref);
        }
        if (pay && event === "payment.failed") {
          pay.status = "failed";
        }
      });
    }

    return NextResponse.json({ received: true });
  } catch {
    return NextResponse.json({ error: "Malformed webhook payload" }, { status: 400 });
  }
}
