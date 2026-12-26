"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createOrderPaymentLink,
  disablePesapalConnection,
  renewCreatedPaymentLink,
  refreshPaymentAttemptStatus,
  savePesapalConnection,
} from "@/app/dashboard/payment-actions";

type Workspace = { id: string; name: string; role: string; currency: string };
type Connection = {
  organization_id: string;
  environment: "sandbox" | "live";
  status: "active" | "disabled";
  enabled: boolean;
  consumer_key_hint: string;
  created_at: string;
};
type Order = {
  id: string;
  organization_id: string;
  order_number: string;
  status: string;
  total_amount: number;
  currency: string;
  customer_name: string;
  created_at: string;
};
type PaymentAttempt = {
  id: string;
  organization_id: string;
  order_id: string;
  order_number: string;
  environment: "sandbox" | "live";
  status: string;
  amount: number;
  currency: string;
  created_at: string;
  expires_at: string;
  provider_tracking_id: string | null;
};

function money(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en-UG", {
      style: "currency",
      currency,
      maximumFractionDigits: 2,
    }).format(value);
  } catch {
    return currency + " " + value.toLocaleString("en-UG");
  }
}

export function PaymentsSettingsPanel({
  workspaces,
  connections,
  orders,
  attempts,
  serviceAvailable,
}: {
  workspaces: Workspace[];
  connections: Connection[];
  orders: Order[];
  attempts: PaymentAttempt[];
  serviceAvailable: boolean;
}) {
  const router = useRouter();
  const [workspaceId, setWorkspaceId] = useState(workspaces[0]?.id ?? "");
  const [environment, setEnvironment] = useState<"sandbox" | "live">("sandbox");
  const [paymentEnvironment, setPaymentEnvironment] = useState<"sandbox" | "live">("sandbox");
  const [consumerKey, setConsumerKey] = useState("");
  const [consumerSecret, setConsumerSecret] = useState("");
  const [notice, setNotice] = useState("");
  const [noticeError, setNoticeError] = useState(false);
  const [paymentLink, setPaymentLink] = useState("");
  const [busyOrder, setBusyOrder] = useState("");
  const [busyAttempt, setBusyAttempt] = useState("");
  const [isPending, startTransition] = useTransition();

  const currentWorkspace = workspaces.find((item) => item.id === workspaceId);
  const canManage = currentWorkspace?.role === "owner" || currentWorkspace?.role === "admin";
  const visibleOrders = useMemo(
    () => orders.filter((order) => order.organization_id === workspaceId),
    [orders, workspaceId],
  );
  const visibleConnections = connections.filter((item) => item.organization_id === workspaceId);
  const visibleAttempts = attempts.filter((item) => item.organization_id === workspaceId);

  function showMessage(message: string, failed = false) {
    setNotice(message);
    setNoticeError(failed);
  }

  function connectAccount(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!workspaceId || !consumerKey.trim() || !consumerSecret.trim() || isPending) return;
    if (environment === "live" && !window.confirm(
      "This connects a real Pesapal merchant account. Only continue after this business has completed Pesapal onboarding and received live API credentials. Real customer payments may be collected."
    )) return;
    setNotice("");
    setPaymentLink("");
    startTransition(async () => {
      const result = await savePesapalConnection({
        organizationId: workspaceId,
        environment,
        consumerKey,
        consumerSecret,
      });
      showMessage(result.message, !result.ok);
      if (result.ok) {
        setConsumerKey("");
        setConsumerSecret("");
        window.location.reload();
      }
    });
  }

  function disableAccount(connectionEnvironment: "sandbox" | "live") {
    if (!window.confirm("Disable online payments for this business in the " + connectionEnvironment + " environment?")) return;
    startTransition(async () => {
      const result = await disablePesapalConnection({
        organizationId: workspaceId,
        environment: connectionEnvironment,
      });
      showMessage(result.message, !result.ok);
      if (result.ok) window.location.reload();
    });
  }

  function makeLink(orderId: string) {
    if (isPending) return;
    if (paymentEnvironment === "live" && !window.confirm(
      "This will create a real customer payment request using this business's live Pesapal account. Continue only when the business is approved for live payments."
    )) return;
    setBusyOrder(orderId);
    setPaymentLink("");
    startTransition(async () => {
      const result = await createOrderPaymentLink({ orderId, environment: paymentEnvironment });
      setBusyOrder("");
      showMessage(result.message, !result.ok);
      if (result.ok && result.url) setPaymentLink(result.url);
    });
  }

  function renewLink(attemptId: string) {
    if (isPending) return;
    setBusyAttempt(attemptId);
    setPaymentLink("");
    startTransition(async () => {
      const result = await renewCreatedPaymentLink({ attemptId });
      setBusyAttempt("");
      showMessage(result.message, !result.ok);
      if (result.ok && result.url) {
        setPaymentLink(result.url);
        router.refresh();
      }
    });
  }

  function refreshAttempt(attemptId: string) {
    if (isPending) return;
    setBusyAttempt(attemptId);
    startTransition(async () => {
      const result = await refreshPaymentAttemptStatus({ attemptId });
      setBusyAttempt("");
      showMessage(result.message, !result.ok);
      if (result.ok) window.location.reload();
    });
  }

  async function copyPaymentLink() {
    if (!paymentLink) return;
    try {
      await navigator.clipboard.writeText(paymentLink);
      showMessage("Payment link copied. Send it to the customer.");
    } catch {
      showMessage("Copy was blocked by this browser. Select and copy the payment link below.");
    }
  }

  return (
    <section className="module-page">
      <div className="module-page-heading">
        <div>
          <p className="eyebrow">PAYMENTS & CHECKOUT</p>
          <h1>Accept customer payments</h1>
          <p className="muted">
            Connect your own merchant account, then create a secure payment link for a confirmed order.
          </p>
        </div>
      </div>

      {notice && (
        <p className={noticeError ? "inline-notice error-notice" : "inline-notice success-notice"} role="status">
          {notice}
        </p>
      )}

      {!serviceAvailable && (
        <div className="module-empty">
          <h2>XiAV payment backend needs configuration</h2>
          <p>
            Before a business can connect Pesapal, the platform administrator must add
            <code> SUPABASE_SECRET_KEY </code> (preferred) or <code> SUPABASE_SERVICE_ROLE_KEY </code>
            as a Sensitive, server-only Vercel environment variable. XiAV's encryption key is already
            provisioned and the payment database migrations are applied. Never put the Supabase secret
            in browser-visible settings or Git.
          </p>
        </div>
      )}

      {workspaces.length === 0 ? (
        <div className="module-empty">
          <h2>Create a business workspace first</h2>
          <p>Payment accounts are connected to individual business workspaces.</p>
        </div>
      ) : (
        <>
          <label className="field">
            Business workspace
            <select value={workspaceId} onChange={(event) => { setWorkspaceId(event.target.value); setPaymentLink(""); setNotice(""); }}>
              {workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>{workspace.name} · {workspace.currency}</option>
              ))}
            </select>
          </label>

          <div className="module-card" style={{ marginTop: 16 }}>
            <p className="eyebrow">MERCHANT CONNECTION</p>
            <h2>Pesapal</h2>
            <p className="muted">
              Customer payments settle to this business's own Pesapal merchant account. XiAV does not pool or hold business funds.
            </p>
            {visibleConnections.length ? (
              <div className="payments-connection-list">
                {visibleConnections.map((connection) => (
                  <div className="payments-connection-row" key={connection.organization_id + connection.environment}>
                    <div>
                      <strong>Pesapal · {connection.environment === "sandbox" ? "Test account" : "Live account"}</strong>
                      <p className="muted">
                        Key ending {connection.consumer_key_hint} · {connection.enabled && connection.status === "active" ? "Connected" : "Disabled"}
                      </p>
                    </div>
                    <div>
                      <span className={connection.enabled && connection.status === "active" ? "module-status module-status-active" : "module-status module-status-warning"}>
                        {connection.enabled && connection.status === "active" ? "Enabled" : "Disabled"}
                      </span>
                      {canManage && connection.enabled && (
                        <button className="product-photo-row-action" type="button" disabled={isPending} onClick={() => disableAccount(connection.environment)}>
                          Disable
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="module-helper">No Pesapal merchant account is connected to this business yet.</p>
            )}

            {canManage ? (
              <form className="payments-connect-form" onSubmit={connectAccount}>
                <h3>Connect a merchant account</h3>
                <label className="field">
                  Environment
                  <select value={environment} onChange={(event) => setEnvironment(event.target.value as "sandbox" | "live")}>
                    <option value="sandbox">Sandbox · Test payments only</option>
                    <option value="live">Live · Real customer payments</option>
                  </select>
                </label>
                <label className="field">
                  Pesapal consumer key
                  <input
                    value={consumerKey}
                    onChange={(event) => setConsumerKey(event.target.value)}
                    autoComplete="off"
                    spellCheck={false}
                    maxLength={256}
                    required
                    disabled={!serviceAvailable || isPending}
                  />
                </label>
                <label className="field">
                  Pesapal consumer secret
                  <input
                    type="password"
                    value={consumerSecret}
                    onChange={(event) => setConsumerSecret(event.target.value)}
                    autoComplete="new-password"
                    maxLength={512}
                    required
                    disabled={!serviceAvailable || isPending}
                  />
                  <span className="field-help">Credentials are tested with Pesapal and stored encrypted by XiAV. They are never sent to the customer's browser.</span>
                </label>
                <button className="button button-primary" type="submit" disabled={!serviceAvailable || isPending}>
                  {isPending ? "Connecting…" : "Test and connect Pesapal"}
                </button>
              </form>
            ) : (
              <p className="module-helper">Only this business's owner or admin can connect or disable a payment account.</p>
            )}
          </div>

          <div className="module-card" style={{ marginTop: 16 }}>
            <p className="eyebrow">PAYMENT ACTIVITY</p>
            <h2>Recent customer payments</h2>
            <p className="muted">
              XiAV checks pending transactions with Pesapal. Staff cannot manually mark an online transaction as paid.
            </p>
            {visibleAttempts.length ? (
              <div className="payments-order-list">
                {visibleAttempts.map((attempt) => {
                  const canRefresh = ["pending", "failed", "reversed", "under_review"].includes(attempt.status);
                  const expired = attempt.status === "created" && new Date(attempt.expires_at).getTime() <= Date.now();
                  const label = expired ? "Payment link expired" :
                    attempt.status === "created" ? "Link created · awaiting customer" :
                    attempt.status === "pending" ? "Payment pending" :
                    attempt.status === "completed" ? "Payment verified" :
                    attempt.status === "failed" ? "Payment failed" :
                    attempt.status === "reversed" ? "Payment reversed" :
                    attempt.status === "under_review" ? "Needs review" : attempt.status;
                  const tone = attempt.status === "completed"
                    ? "module-status module-status-active"
                    : ["failed", "reversed", "under_review"].includes(attempt.status)
                      ? "module-status module-status-warning"
                      : "module-status";
                  return (
                    <article className="payments-order-row" key={attempt.id}>
                      <div>
                        <strong>{attempt.order_number}</strong>
                        <p>{money(attempt.amount, attempt.currency)} · {attempt.environment === "sandbox" ? "Sandbox" : "Live"}</p>
                        <span className={tone}>{label}</span>
                        <p className="module-helper">{new Date(attempt.created_at).toLocaleString("en-UG")}</p>
                      </div>
                      {(attempt.status === "created" || attempt.status === "pending") && (
                        <button
                          className="button button-secondary"
                          type="button"
                          disabled={!serviceAvailable || isPending || busyAttempt === attempt.id}
                          onClick={() => renewLink(attempt.id)}
                        >
                          {busyAttempt === attempt.id ? "Preparing…" : "Get share link"}
                        </button>
                      )}
                      {canRefresh ? (
                        <button
                          className="button button-secondary"
                          type="button"
                          disabled={!serviceAvailable || isPending || busyAttempt === attempt.id}
                          onClick={() => refreshAttempt(attempt.id)}
                        >
                          {busyAttempt === attempt.id ? "Checking…" : "Check status"}
                        </button>
                      ) : null}
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="module-helper">No payment attempts have been created for this business yet.</p>
            )}
          </div>

          <div className="module-card" style={{ marginTop: 16 }}>
            <p className="eyebrow">PAYMENT LINKS</p>
            <h2>Request payment for an order</h2>
            <p className="muted">
              Only confirmed, unpaid orders are eligible. XiAV fixes the amount and currency from the saved order.
            </p>
            <label className="field">
              Payment environment
              <select
                value={paymentEnvironment}
                onChange={(event) => setPaymentEnvironment(event.target.value as "sandbox" | "live")}
                disabled={isPending}
              >
                <option value="sandbox">Sandbox · Test payments</option>
                <option value="live">Live · Real customer payments</option>
              </select>
            </label>
            {visibleOrders.length ? (
              <div className="payments-order-list">
                {visibleOrders.map((order) => (
                  <article className="payments-order-row" key={order.id}>
                    <div>
                      <strong>{order.order_number}</strong>
                      <p>{order.customer_name} · {money(Number(order.total_amount), order.currency)}</p>
                      <span className="module-helper">{order.status}</span>
                    </div>
                    <button
                      className="button button-secondary"
                      type="button"
                      disabled={!serviceAvailable || isPending || busyOrder === order.id}
                      onClick={() => makeLink(order.id)}
                    >
                      {busyOrder === order.id ? "Creating…" : "Create payment link"}
                    </button>
                  </article>
                ))}
              </div>
            ) : (
              <p className="module-helper">There are no confirmed unpaid orders in this workspace.</p>
            )}
            {paymentLink && (
              <div className="public-store-result public-store-result-success" style={{ marginTop: 14 }}>
                <strong>Payment link ready</strong>
                <input aria-label="Customer payment link" readOnly value={paymentLink} onFocus={(event) => event.currentTarget.select()} />
                <button className="button button-primary" type="button" onClick={copyPaymentLink}>Copy link</button>
                <p>Share this link with the customer. It expires in 24 hours.</p>
              </div>
            )}
          </div>
        </>
      )}
    </section>
  );
}
