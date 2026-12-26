import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createPaymentAdminClient } from "@/lib/payments/admin";
import { DashboardShell } from "@/components/dashboard-shell";
import { PaymentsSettingsPanel } from "@/components/payments-settings-panel";
import { resolveCurrency } from "@/lib/money/currency";
import { preferredPersonName } from "@/lib/profile/prefs";

export const dynamic = "force-dynamic";

export default async function PaymentsPage() {
  if (!isSupabaseConfigured()) redirect("/");
  const supabase = await createClient();
  const { data: auth, error: authError } = await supabase.auth.getClaims();
  const claims = auth?.claims;
  if (authError || !claims?.sub) redirect("/login");

  const userId = claims.sub;
  const email = typeof claims.email === "string" ? claims.email : "Signed-in account";
  const [profile, memberships] = await Promise.all([
    supabase.from("profiles").select("display_name").eq("id", userId).maybeSingle(),
    supabase.from("organization_members").select("organization_id,role").eq("user_id", userId).order("created_at"),
  ]);

  const memberRows = memberships.data ?? [];
  const ids = memberRows.map((row) => row.organization_id);
  const { data: organizationRows } = ids.length
    ? await supabase.from("organizations").select("id,name,default_currency").in("id", ids).eq("is_archived", false)
    : { data: [] };

  const workspaces = (organizationRows ?? []).map((row) => ({
    id: row.id,
    name: row.name,
    currency: resolveCurrency(row.default_currency),
    role: memberRows.find((member) => member.organization_id === row.id)?.role ?? "member",
  }));

  let serviceAvailable = true;
  let connections: Array<{
    organization_id: string;
    environment: "sandbox" | "live";
    status: "active" | "disabled";
    enabled: boolean;
    consumer_key_hint: string;
    created_at: string;
  }> = [];

  try {
    if (ids.length) {
      const admin = createPaymentAdminClient();
      const { data, error } = await admin
        .from("payment_connections")
        .select("organization_id,environment,status,enabled,consumer_key_hint,created_at")
        .in("organization_id", ids)
        .eq("provider", "pesapal")
        .order("created_at", { ascending: false });
      if (error) throw error;
      connections = (data ?? []) as typeof connections;
    } else {
      // Still check that the platform service key exists before presenting setup as available.
      createPaymentAdminClient();
    }
  } catch {
    serviceAvailable = false;
  }

  const { data: orderRows } = ids.length
    ? await supabase
        .from("orders")
        .select("id,organization_id,order_number,status,payment_status,total_amount,currency,customer_id,created_at")
        .in("organization_id", ids)
        .in("status", ["confirmed", "processing"])
        .eq("payment_status", "unpaid")
        .gt("total_amount", 0)
        .order("created_at", { ascending: false })
        .limit(100)
    : { data: [] };

  const customerIds = Array.from(new Set((orderRows ?? []).map((row) => row.customer_id).filter(Boolean))) as string[];
  const { data: customerRows } = customerIds.length
    ? await supabase.from("customers").select("id,name").in("id", customerIds)
    : { data: [] };
  const customerNames = new Map((customerRows ?? []).map((customer) => [customer.id, customer.name]));

  const orders = (orderRows ?? []).map((order) => ({
    id: order.id,
    organization_id: order.organization_id,
    order_number: order.order_number,
    status: order.status,
    total_amount: Number(order.total_amount),
    currency: resolveCurrency(order.currency),
    customer_name: order.customer_id ? customerNames.get(order.customer_id) ?? "Customer" : "Customer",
    created_at: order.created_at,
  }));

  let attempts: Array<{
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
  }> = [];

  if (serviceAvailable && ids.length) {
    try {
      const admin = createPaymentAdminClient();
      const { data: attemptRows, error: attemptError } = await admin
        .from("payment_attempts")
        .select("id,organization_id,order_id,environment,status,amount,currency,created_at,expires_at,provider_tracking_id")
        .in("organization_id", ids)
        .order("created_at", { ascending: false })
        .limit(100);
      if (attemptError) throw attemptError;

      const attemptOrderIds = Array.from(new Set((attemptRows ?? []).map((row) => row.order_id)));
      const { data: attemptOrders } = attemptOrderIds.length
        ? await supabase.from("orders").select("id,order_number").in("id", attemptOrderIds)
        : { data: [] };
      const orderNumberById = new Map((attemptOrders ?? []).map((row) => [row.id, row.order_number]));

      attempts = (attemptRows ?? []).map((row) => ({
        id: row.id,
        organization_id: row.organization_id,
        order_id: row.order_id,
        order_number: orderNumberById.get(row.order_id) ?? "Order",
        environment: row.environment,
        status: row.status,
        amount: Number(row.amount),
        currency: resolveCurrency(row.currency),
        created_at: row.created_at,
        expires_at: row.expires_at,
        provider_tracking_id: row.provider_tracking_id,
      }));
    } catch {
      attempts = [];
    }
  }

  const displayName = preferredPersonName(profile.data?.display_name, email);
  return (
    <DashboardShell email={email} displayName={displayName} activeSection="payments">
      <PaymentsSettingsPanel
        workspaces={workspaces}
        connections={connections}
        orders={orders}
        attempts={attempts}
        serviceAvailable={serviceAvailable}
      />
    </DashboardShell>
  );
}
