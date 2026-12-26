import "server-only";

import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabasePublicConfig } from "@/lib/supabase/env";

/**
 * The service key is used only by server payment routes for public IPN/status
 * handling. It must never be returned to a client or used in a NEXT_PUBLIC_ var.
 */
export function createPaymentAdminClient() {
  const { url } = getSupabasePublicConfig();
  const secret =
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim();

  if (!secret) {
    throw new Error(
      "XiAV payment backend is not configured. Add SUPABASE_SERVICE_ROLE_KEY as a server-only Vercel environment variable.",
    );
  }

  return createSupabaseClient(url, secret, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
    global: {
      headers: { "X-XiAV-Service": "payments" },
    },
  });
}

export function getPaymentsSiteUrl(): string {
  const raw = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (!raw) throw new Error("NEXT_PUBLIC_SITE_URL is not configured.");

  const parsed = new URL(raw);
  if (parsed.protocol !== "https:" && process.env.NODE_ENV === "production") {
    throw new Error("Payment callback URLs must use HTTPS in production.");
  }
  return parsed.origin;
}
