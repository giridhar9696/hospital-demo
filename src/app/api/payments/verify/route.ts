import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isRazorpayConfigured, verifyRazorpaySignature } from "@/backend/payments/razorpay";

export async function POST(req: NextRequest) {
  try {
    const { order_id, payment_id, signature, demo } = await req.json();
    if (!order_id) {
      return NextResponse.json({ error: "Missing order_id" }, { status: 400 });
    }

    if (isRazorpayConfigured() && !demo) {
      if (!payment_id || !signature) {
        return NextResponse.json({ error: "Missing payment signature fields" }, { status: 400 });
      }
      const valid = verifyRazorpaySignature(order_id, payment_id, signature);
      if (!valid) {
        return NextResponse.json({ error: "Payment signature verification failed." }, { status: 400 });
      }
      return NextResponse.json({ verified: true, payment_id });
    }

    // Demo verification returns a deterministic synthetic payment ID
    return NextResponse.json({
      verified: true,
      mode: "demo",
      payment_id: payment_id || `pay_demo_${crypto.randomBytes(5).toString("hex")}`,
    });
  } catch {
    return NextResponse.json({ error: "Verification error" }, { status: 500 });
  }
}
