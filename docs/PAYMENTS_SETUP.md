# XiAV Payments Setup

**Current state:** payment code is in the XiAV payments feature branch. The additive database migration is installed on the active production Supabase project. Live payment collection is not enabled.

## 1. Platform setup

The following changes are already in place:

- Supabase project: \`adlgvulrhwemvzwvhpbk\`.
- Migration \`xiav_secure_merchant_payments\` is applied.
- Migration \`xiav_payment_fk_indexes\` is applied.
- \`payment_connections\`, \`payment_attempts\` and \`payment_events\` exist with RLS enabled.
- Anonymous and authenticated users cannot read or write those tables or execute \`apply_verified_pesapal_payment\`.
- Vercel already has \`XIAV_PAYMENT_ENCRYPTION_KEY\` stored as a Sensitive server-only variable for Preview and Production. Do not rotate it unless all stored merchant credentials are re-encrypted.

The one platform credential still required is the Supabase secret API key:

1. Open [XiAV Supabase API Keys](https://supabase.com/dashboard/project/adlgvulrhwemvzwvhpbk/settings/api-keys).
2. Copy the **Secret key** beginning with \`sb_secret_\`. Supabase recommends secret keys for backend components; they bypass RLS and must never be exposed to browsers or mobile apps.
3. Open [XiAV Vercel Environment Variables](https://vercel.com/khisaivanug-crypto/realai/settings/environment-variables).
4. Add \`SUPABASE_SECRET_KEY\` with the copied value, type **Sensitive**, target **Preview** and **Production**.
5. Save it and redeploy the Preview/Production deployment when the corresponding code is merged/deployed.

The code also accepts the legacy Supabase \`service_role\` JWT under \`SUPABASE_SERVICE_ROLE_KEY\`, but the new \`sb_secret_\` key is preferred. Do not send the secret key to ChatGPT, paste it into an issue, commit it to Git, or add a \`NEXT_PUBLIC_\` prefix.

## 2. Connect a business to Pesapal Sandbox

After the payments code is deployed and the Supabase server key is configured:

1. Sign in to XiAV and open **Payments** at \`/dashboard/payments\`.
2. Select the business workspace.
3. Choose **Sandbox · Test payments only**.
4. Enter the Uganda Pesapal sandbox consumer key and secret obtained from the official [Pesapal test data page](https://developer.pesapal.com/start/test-data/).
5. Select **Test and connect Pesapal**. XiAV validates the credentials and registers its IPN notification URL before saving an AES-256-GCM encrypted credential record for that business.
6. Use a confirmed, unpaid order to create an expiring payment link and complete a sandbox checkout.

Sandbox keys are separate from live keys. A sandbox payment is a demonstration transaction against Pesapal's demo merchant; it does not pay a business or move real money.

## 3. Live merchant setup

Do not select Live until the business has completed Pesapal's onboarding/KYC and has received its own live API credentials. The business owner/admin connects these credentials under **Payments → Live**. Each business's customer funds settle to that business's Pesapal merchant account; XiAV does not pool funds or split payouts.

The hosted payment page displays the methods that Pesapal enables for that business account. Mobile Money and card methods vary by market, merchant approval and provider setup. XiAV must not promise an unavailable payment method.

## 4. Payment security model

- Merchant secrets are encrypted at application level before entering Postgres.
- Only server-side payment actions and callback handlers can use the Supabase secret key.
- Public payment URLs contain 256-bit random tokens; only the token hash is stored.
- Payment links expire after 24 hours.
- A provider callback/IPN is only a notification signal. XiAV calls Pesapal's Get Transaction Status API from the server.
- The order is marked paid only after the verified provider result matches the stored tracking ID, merchant reference, amount and currency, and the order has not changed or been cancelled.
- Pending, failed, reversed, duplicate, mismatched and stale-order outcomes cannot silently mark an order paid.
- Payment confirmation does not fulfil an order, deduct additional stock, transfer supplier funds or run escrow.

## 5. Official provider references

- [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)
- [Pesapal API v3 authentication](https://developer.pesapal.com/api/authentication/)
- [Pesapal submit order](https://developer.pesapal.com/api/submit-order/)
- [Pesapal get transaction status](https://developer.pesapal.com/api/transaction-status/)
- [Pesapal IPN notifications](https://developer.pesapal.com/guides/ipn/)
- [Pesapal sandbox test data](https://developer.pesapal.com/start/test-data/)
