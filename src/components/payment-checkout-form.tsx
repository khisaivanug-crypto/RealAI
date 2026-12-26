"use client";

import { useState } from "react";
import { startPublicPesapalCheckout } from "@/app/dashboard/payment-actions";

export function PaymentCheckoutForm({
  token,
  initialName,
  initialPhone,
  initialEmail,
  resumeOnly = false,
}: {
  token: string;
  initialName: string;
  initialPhone: string;
  initialEmail: string;
  resumeOnly?: boolean;
}) {
  const [name, setName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [email, setEmail] = useState(initialEmail);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function pay(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setMessage("");
    try {
      const result = await startPublicPesapalCheckout({
        token,
        customerName: name,
        customerPhone: phone,
        customerEmail: email,
      });
      if (!result.ok || !result.url) {
        setMessage(result.message);
        return;
      }
      window.location.assign(result.url);
    } catch {
      setMessage("XiAV could not start the checkout. Please retry or contact the business.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="public-store-request-form" onSubmit={pay}>
      <div>
        <p className="eyebrow">CUSTOMER DETAILS</p>
        <h2>{resumeOnly ? "Return to Pesapal secure checkout" : "Where can Pesapal reach you?"}</h2>
        <p className="muted">Use a phone number or email address for this payment.</p>
      </div>
      <label className="field">
        Your name
        <input value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={120} autoComplete="name" required disabled={busy} />
      </label>
      <label className="field">
        Mobile number
        <input value={phone} onChange={(event) => setPhone(event.target.value)} type="tel" inputMode="tel" placeholder="+256..." maxLength={24} autoComplete="tel" disabled={busy} />
      </label>
      <label className="field">
        Email address (optional)
        <input value={email} onChange={(event) => setEmail(event.target.value)} type="email" maxLength={254} autoComplete="email" disabled={busy} />
      </label>
      {message && <p className="inline-notice error-notice" role="alert">{message}</p>}
      <button className="button button-primary public-store-submit" type="submit" disabled={busy}>
        {busy ? "Connecting to Pesapal…" : resumeOnly ? "Return to existing checkout" : "Continue to secure payment"}
      </button>
      <p className="field-help">
        Payment details are entered on Pesapal's secure hosted checkout. XiAV never asks for a card number, CVV or wallet PIN.
      </p>
    </form>
  );
}
