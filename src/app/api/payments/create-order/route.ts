import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getRazorpayClient, isRazorpayConfigured } from "@/backend/payments/razorpay";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const amountInINR = Number(body.amount);
    if (!Number.isFinite(amountInINR) || amountInINR <= 0) {
      return NextResponse.json({ error: "Invalid payment amount" }, { status: 400 });
    }

    const receipt = `nvr_${Date.now().toString(36)}`;
    if (isRazorpayConfigured()) {
      const razorpay = getRazorpayClient()!;
      const order = await razorpay.orders.create({
        amount: Math.round(amountInINR * 100),
        currency: "INR",
        receipt,
      });
      return NextResponse.json({
        mode: "razorpay",
        order_id: order.id,
        amount: order.amount,
        currency: order.currency,
        key_id: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      });
    }

    // Safe Test/Demo simulation order (never claims live money moved)
    return NextResponse.json({
      mode: "demo",
      order_id: `order_demo_${crypto.randomBytes(5).toString("hex")}`,
      amount: Math.round(amountInINR * 100),
      currency: "INR",
    });
  } catch {
    return NextResponse.json({ error: "Unable to create payment order." }, { status: 500 });
  }
}
