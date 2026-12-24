"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/frontend/components/common/button";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-[32px] font-light text-navy tracking-[-0.02em] mb-2">
          Reset password
        </h1>
        <p className="text-[14.5px] text-ink-muted">
          Enter your registered email address to receive a password recovery link (configured via Supabase Auth in production).
        </p>
      </div>
      {sent ? (
        <div className="bg-canvas border border-hairline rounded-[4px] p-6 space-y-3">
          <CheckCircle2 className="w-6 h-6 text-teal" />
          <p className="text-[14.5px] text-ink">
            If an account exists for <strong>{email}</strong>, a password recovery email has been queued.
          </p>
          <Link href="/login" className="text-[14px] font-medium text-navy underline underline-offset-4 inline-block">
            Return to sign in
          </Link>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setSent(true);
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-[13px] font-medium text-ink-strong mb-1.5" htmlFor="fp-email">Email address</label>
            <input
              id="fp-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full h-11 px-3.5 border border-hairline-strong rounded-[4px] text-[15px]"
            />
          </div>
          <Button type="submit" className="w-full h-11">Send reset link</Button>
          <Link href="/login" className="block text-center text-[13.5px] text-ink-muted hover:text-navy pt-2">
            ← Back to sign in
          </Link>
        </form>
      )}
    </div>
  );
}
