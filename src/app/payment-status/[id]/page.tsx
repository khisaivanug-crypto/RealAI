import Link from "next/link";
import { notFound } from "next/navigation";
import { createPaymentAdminClient } from "@/lib/payments/admin";
import { formatMoney } from "@/lib/money/currency";

export const dynamic = "force-dynamic";

export default async function PaymentStatusPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)) notFound();

  let attempt: { id: string; organization_id: string; order_id: string; amount: number | string; currency: string; status: string } | null = null;
  let order: { order_number: string; payment_status: string } | null = null;
  let business: { name: string } | null = null;
  try {
    const admin = createPaymentAdminClient();
    const result = await admin.from("payment_attempts")
      .select("id,organization_id,order_id,amount,currency,status")
      .eq("id", id)
      .maybeSingle();
    attempt = result.data;
    if (attempt) {
      const [orderResult,businessResult] = await Promise.all([
        admin.from("orders").select("order_number,payment_status").eq("id",attempt.order_id).eq("organization_id",attempt.organization_id).maybeSingle(),
        admin.from("organizations").select("name").eq("id",attempt.organization_id).maybeSingle(),
      ]);
      order = orderResult.data;
      business = businessResult.data;
    }
  } catch {
    return <main className="public-store-page"><section className="public-store-empty"><h1>Payment status unavailable</h1><p>Please contact the business and quote your order number.</p></section></main>;
  }
  if (!attempt || !order || !business) notFound();

  const paid = attempt.status === "completed" && order.payment_status === "paid";
  const businessMarkedPaid = order.payment_status === "paid" && attempt.status !== "completed";
  const needsHelp = attempt.status === "reversed" || attempt.status === "under_review" ||
    ["partially_paid", "refunded", "under_review"].includes(order.payment_status);
  const failed = attempt.status === "failed";

  return (
    <main className="public-store-page">
      <nav className="public-store-nav">
        <Link href="/"><img src="/xiav-primary-logo.webp" alt="XiAV" width="116" height="42" /></Link>
        <span className="public-store-powered">Payment status</span>
      </nav>
      <section className="public-store-empty">
        <p className="eyebrow">ORDER {order.order_number}</p>
        <h1>{paid ? "Payment received" : businessMarkedPaid ? "Order already marked paid" : needsHelp ? "Payment needs review" : failed ? "Payment not completed" : "Payment is processing"}</h1>
        <p>{business.name}</p>
        <strong>{formatMoney(Number(attempt.amount), attempt.currency)}</strong>
        <p>
          {paid
            ? "Pesapal confirmed this transaction and XiAV recorded the order as paid."
            : businessMarkedPaid
              ? "The business has marked this order as paid. Do not pay again through this link; contact the business if you need confirmation."
              : needsHelp
                ? "The order or payment provider reported a reversal, partial payment or mismatch that needs the business to review. Do not pay again until the business confirms."
                : failed
                  ? "Pesapal did not complete this transaction. Contact the business before trying again."
                  : "XiAV has not received a completed payment confirmation yet. Do not pay again while this status is pending."}
        </p>
        <Link href="/">Return to XiAV</Link>
      </section>
      <footer className="public-store-footer"><span>Powered by XiAV · verified payment status</span></footer>
    </main>
  );
}
