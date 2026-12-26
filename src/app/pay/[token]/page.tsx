import Link from "next/link";
import { notFound } from "next/navigation";
import { createPaymentAdminClient } from "@/lib/payments/admin";
import { hashPublicPaymentToken } from "@/lib/payments/crypto";
import { PaymentCheckoutForm } from "@/components/payment-checkout-form";
import { formatMoney } from "@/lib/money/currency";

export const dynamic = "force-dynamic";

export default async function PublicPaymentPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{40,60}$/.test(token)) notFound();

  let attempt: {
    id: string;
    organization_id: string;
    order_id: string;
    amount: number | string;
    currency: string;
    status: string;
    customer_name: string;
    customer_phone: string | null;
    customer_email: string | null;
    expires_at: string;
  } | null = null;
  let order: { order_number: string; status: string; payment_status: string } | null = null;
  let business: { name: string } | null = null;
  let lines: Array<{ product_name_snapshot: string; quantity: number | string; unit_price: number | string }> = [];

  try {
    const admin = createPaymentAdminClient();
    const { data } = await admin
      .from("payment_attempts")
      .select("id,organization_id,order_id,amount,currency,status,customer_name,customer_phone,customer_email,expires_at")
      .eq("public_token_hash", hashPublicPaymentToken(token))
      .maybeSingle();
    attempt = data;
    if (attempt) {
      const [orderResult, businessResult, linesResult] = await Promise.all([
        admin.from("orders").select("order_number,status,payment_status").eq("id", attempt.order_id).eq("organization_id", attempt.organization_id).maybeSingle(),
        admin.from("organizations").select("name").eq("id", attempt.organization_id).maybeSingle(),
        admin.from("order_items").select("product_name_snapshot,quantity,unit_price").eq("order_id", attempt.order_id).eq("organization_id", attempt.organization_id).order("created_at"),
      ]);
      order = orderResult.data;
      business = businessResult.data;
      lines = linesResult.data ?? [];
    }
  } catch {
    return (
      <main className="public-store-page">
        <nav className="public-store-nav"><Link href="/">XiAV</Link><span className="public-store-powered">Secure payments</span></nav>
        <section className="public-store-empty">
          <h1>Payment checkout is temporarily unavailable</h1>
          <p>The XiAV payment backend is being configured. Please contact the business before trying again.</p>
        </section>
      </main>
    );
  }

  if (!attempt || !order || !business) notFound();
  const expired = attempt.status !== "pending" && (
    new Date(attempt.expires_at).getTime() <= Date.now() || attempt.status === "expired"
  );
  const paid = attempt.status === "completed" && order.payment_status === "paid";
  const orderAlreadyPaid = order.payment_status === "paid" && attempt.status !== "completed";
  const orderNeedsReview = ["partially_paid", "refunded", "under_review"].includes(order.payment_status);
  const attemptNeedsReview = ["failed", "reversed", "under_review", "completed"].includes(attempt.status);

  return (
    <main className="public-store-page">
      <nav className="public-store-nav">
        <Link href="/" aria-label="XiAV home">
          <img src="/xiav-primary-logo.webp" alt="XiAV" width="116" height="42" />
        </Link>
        <span className="public-store-powered">Secure payment</span>
      </nav>
      <section className="public-store-hero">
        <span className="public-store-badge"><i /> SECURE CHECKOUT</span>
        <p className="eyebrow">PAYMENT TO</p>
        <h1>{business.name}</h1>
        <p className="public-store-description">Order {order.order_number}</p>
      </section>
      <section className="public-store-checkout">
        <div className="public-store-request-total">
          <span>Amount due</span>
          <strong>{formatMoney(Number(attempt.amount), attempt.currency)}</strong>
          <small>This amount was confirmed by the business. It is not editable at checkout.</small>
        </div>
        <div className="payments-public-lines">
          {lines.map((line, index) => (
            <div className="storefront-request-line" key={index}>
              <span>{line.product_name_snapshot} · {Number(line.quantity).toLocaleString("en-UG")}</span>
              <strong>{formatMoney(Number(line.quantity) * Number(line.unit_price), attempt.currency)}</strong>
            </div>
          ))}
        </div>
        {paid ? (
          <div className="public-store-result public-store-result-success">
            <strong>Payment received</strong>
            <p>This order is recorded as paid. Keep the order reference for your records.</p>
          </div>
        ) : orderAlreadyPaid ? (
          <div className="public-store-result">
            <strong>This order is already marked as paid</strong>
            <p>The business has recorded payment for this order. Do not pay again. Contact {business.name} if you need confirmation.</p>
          </div>
        ) : expired ? (
          <div className="public-store-result public-store-result-error">
            <strong>Payment link expired</strong>
            <p>Contact {business.name} and ask for a new payment link.</p>
          </div>
        ) : orderNeedsReview || attemptNeedsReview ? (
          <div className="public-store-result public-store-result-error">
            <strong>Payment needs assistance</strong>
            <p>This order or payment attempt needs the business to review it. Do not pay again until {business.name} confirms what to do.</p>
          </div>
        ) : attempt.status === "pending" ? (
          <>
            <div className="public-store-result">
              <strong>Payment processing</strong>
              <p>Pesapal is still processing this payment. You can return to the same secure checkout below. Do not start a second payment.</p>
            </div>
            <PaymentCheckoutForm
              token={token}
              initialName={attempt.customer_name}
              initialPhone={attempt.customer_phone ?? ""}
              initialEmail={attempt.customer_email ?? ""}
              resumeOnly
            />
          </>
        ) : (
          <>
            <p className="muted">
              Continue to Pesapal's hosted checkout. Available Mobile Money and card methods depend on the business's verified Pesapal account.
            </p>
            <PaymentCheckoutForm
              token={token}
              initialName={attempt.customer_name}
              initialPhone={attempt.customer_phone ?? ""}
              initialEmail={attempt.customer_email ?? ""}
            />
          </>
        )}
      </section>
      <footer className="public-store-footer">
        <span>Powered by XiAV · secure payment verification</span>
        <Link href="/">XiAV</Link>
      </footer>
    </main>
  );
}
