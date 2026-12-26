import "server-only";

import { isPesapalPendingPayment, normalisePesapalStatusCode } from "@/lib/payments/rules";

export type PesapalEnvironment = "sandbox" | "live";

export type PesapalCredentials = {
  consumerKey: string;
  consumerSecret: string;
};

export type PesapalStatus = {
  payment_method?: string | null;
  amount?: number | string | null;
  confirmation_code?: string | null;
  order_tracking_id?: string | null;
  payment_status_description?: string | null;
  description?: string | null;
  status_code?: number | string | null;
  merchant_reference?: string | null;
  currency?: string | null;
  payment_account?: string | null;
  status?: string | null;
  error?: { message?: string; code?: string } | null;
};

type PesapalToken = { token?: string; expiryDate?: string; status?: string; error?: unknown };
type PesapalIPN = { ipn_id?: string; status?: string; error?: unknown };
type PesapalOrder = {
  order_tracking_id?: string;
  merchant_reference?: string;
  redirect_url?: string;
  status?: string;
  error?: unknown;
};

function baseUrl(environment: PesapalEnvironment): string {
  return environment === "sandbox"
    ? "https://cybqa.pesapal.com/pesapalv3"
    : "https://pay.pesapal.com/v3";
}

async function readJson<T>(response: Response, allowProviderError = false): Promise<T> {
  const body = await response.text();
  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    throw new Error("Pesapal returned an unreadable response.");
  }
  const value = parsed as { status?: string; error?: { message?: string } | null };
  const pendingMobileMoney = allowProviderError &&
    value.status === "500" &&
    isPesapalPendingPayment(0, value.error?.message);

  // Pesapal represents an uncompleted Mobile Money prompt as status_code 0 /
  // "Pending Payment". Some responses can carry the provider error in a 500
  // HTTP response; allow only this exact documented pending case through.
  if (!response.ok && !pendingMobileMoney) {
    throw new Error("Pesapal could not process the request. Check the merchant account and try again.");
  }
  if (!allowProviderError && (value.status === "500" || value.error)) {
    throw new Error(
      typeof value.error?.message === "string"
        ? value.error.message.slice(0, 180)
        : "Pesapal rejected the request.",
    );
  }
  return parsed as T;
}

async function request<T>(
  url: string,
  init: RequestInit,
  allowProviderError = false,
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new Error("Could not reach Pesapal. Check the connection and retry.");
  }
  return readJson<T>(response, allowProviderError);
}

export async function authenticatePesapal(
  environment: PesapalEnvironment,
  credentials: PesapalCredentials,
): Promise<string> {
  const response = await request<PesapalToken>(
    baseUrl(environment) + "/api/Auth/RequestToken",
    {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        consumer_key: credentials.consumerKey,
        consumer_secret: credentials.consumerSecret,
      }),
    },
  );
  if (typeof response.token !== "string" || response.token.length < 20) {
    throw new Error("Pesapal did not accept these merchant credentials.");
  }
  return response.token;
}

export async function registerPesapalIPN(
  environment: PesapalEnvironment,
  token: string,
  notificationUrl: string,
): Promise<string> {
  const response = await request<PesapalIPN>(
    baseUrl(environment) + "/api/URLSetup/RegisterIPN",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + token,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        url: notificationUrl,
        ipn_notification_type: "GET",
      }),
    },
  );
  if (typeof response.ipn_id !== "string" || !response.ipn_id) {
    throw new Error("Pesapal did not return an active notification registration.");
  }
  return response.ipn_id;
}

export async function submitPesapalOrder(input: {
  environment: PesapalEnvironment;
  token: string;
  merchantReference: string;
  amount: number;
  currency: string;
  description: string;
  callbackUrl: string;
  notificationId: string;
  phone: string;
  email: string;
  firstName: string;
  lastName: string;
}): Promise<{ trackingId: string; redirectUrl: string }> {
  const response = await request<PesapalOrder>(
    baseUrl(input.environment) + "/api/Transactions/SubmitOrderRequest",
    {
      method: "POST",
      headers: {
        Authorization: "Bearer " + input.token,
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        id: input.merchantReference,
        currency: input.currency,
        amount: input.amount,
        description: input.description.slice(0, 100),
        callback_url: input.callbackUrl,
        notification_id: input.notificationId,
        billing_address: {
          email_address: input.email || undefined,
          phone_number: input.phone || undefined,
          country_code: "UG",
          first_name: input.firstName.slice(0, 50) || "Customer",
          last_name: input.lastName.slice(0, 50) || "Customer",
        },
      }),
    },
  );

  if (!response.order_tracking_id || !response.redirect_url) {
    throw new Error("Pesapal did not create a hosted checkout for this order.");
  }

  const redirect = new URL(response.redirect_url);
  if (
    redirect.protocol !== "https:" ||
    !(redirect.hostname === "pesapal.com" || redirect.hostname.endsWith(".pesapal.com"))
  ) {
    throw new Error("Pesapal returned an unexpected checkout address.");
  }

  return {
    trackingId: response.order_tracking_id,
    redirectUrl: redirect.toString(),
  };
}

export async function getPesapalTransactionStatus(input: {
  environment: PesapalEnvironment;
  token: string;
  trackingId: string;
}): Promise<PesapalStatus> {
  const url = new URL(baseUrl(input.environment) + "/api/Transactions/GetTransactionStatus");
  url.searchParams.set("orderTrackingId", input.trackingId);
  const result = await request<PesapalStatus>(url.toString(), {
    method: "GET",
    headers: {
      Authorization: "Bearer " + input.token,
      Accept: "application/json",
    },
  }, true);

  const pending = isPesapalPendingPayment(result.status_code, result.error?.message);
  if ((result.status === "500" || result.error) && !pending) {
    throw new Error("Pesapal could not verify this transaction reference.");
  }
  return result;
}

export function pesapalStatusCode(status: PesapalStatus): -1 | 0 | 1 | 2 | 3 {
  return normalisePesapalStatusCode(status.status_code);
}
