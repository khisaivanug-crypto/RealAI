# XiAV Payments Milestone

**Status:** application and database foundation implemented; merchant onboarding and live activation remain gated. No customer payment has been collected by XiAV yet.  
**Initial market:** Uganda.  
**Primary model:** each business is the merchant of record and receives settlement into its own payment-provider merchant account.  
**First provider to validate:** Pesapal hosted checkout.

## 1. The customer experience

XiAV must not ask a customer to pay an unconfirmed estimate. The current storefront correctly treats a basket as an order request: the customer submits their details, the business reviews availability and terms, and acceptance creates a draft order. The payment milestone extends this flow rather than bypassing it.

1. A customer selects products and submits an order request from the business's public XiAV storefront.
2. The business reviews the request, confirms quantities, product availability, delivery or collection terms, and the final payable amount.
3. The business confirms the order using the existing order lifecycle. The business can then create a payment request for that confirmed order.
4. XiAV creates a random, unguessable, expiring payment URL. The business shares it with the customer using its existing contact channel. The first release does not assume an SMS or WhatsApp messaging integration.
5. The customer opens the mobile-friendly payment page, reviews the business name, order reference, amount and currency, and chooses a payment method offered by that merchant's Pesapal account.
6. The customer is redirected to Pesapal's hosted checkout. XiAV never collects or stores card numbers, CVV or wallet PINs.
7. Pesapal sends an asynchronous notification. XiAV uses the notification only to locate the transaction, then asks Pesapal's server API for the authoritative transaction status.
8. XiAV marks an order paid only after the server-side status is completed and the provider's merchant reference, XiAV order reference, amount and currency all match the expected values.
9. XiAV records the verified transaction, adds an audit event and makes a receipt available to the customer and business.

A return to XiAV's success page is not proof of payment. A customer closing the browser, a delayed notification or a provider redirect must never mark an order paid.

## 2. Customer payment choices

The initial Uganda checkout should expose only methods actually enabled for the connected merchant account:

- **MTN Mobile Money**
- **Airtel Money**
- **Visa and Mastercard**
- **Cash on delivery or collection**, only when the business enables it. This is a manual collection workflow and must not be shown as an online payment confirmation.

The gateway and merchant account determine which electronic methods are available. XiAV must not promise every method for every merchant, customer or transaction. The UI should hide unavailable methods and show the supported currency before payment begins.

The first online gateway to validate is Pesapal because its Uganda business offering advertises Mobile Money and card acceptance and it publishes an API v3 hosted-checkout flow. This is a provider-selection decision, not proof that any XiAV merchant account has been approved or activated. Confirm onboarding eligibility, KYC, settlement timing, supported currencies, fees, refund handling and support with Pesapal and the pilot businesses before production.

## 3. Merchant ownership and settlement

- Each business connects its own verified payment-provider merchant account.
- Each business's Pesapal credentials and IPN registration belong to that business and must be scoped to its XiAV workspace.
- The customer pays the business merchant account. XiAV does not receive pooled funds, hold funds, split payouts, run escrow or promise seller settlement.
- XiAV must not collect a business's consumer key or secret through an ordinary storefront form or send it to a browser/mobile client.
- Only authorised workspace owners/admins can add, rotate, test or disconnect payment credentials. Managers and staff may see safe connection status and payment outcomes only when the workspace role permits it.
- A workspace can disable online payments without disabling order requests or manual cash collection.

This model keeps the early product focused on checkout and payment records. A marketplace settlement/split-payment model would create materially different merchant vetting, dispute, chargeback, refund and regulatory responsibilities and is not part of this milestone.

## 4. Proposed application and data boundaries

Build a provider-neutral interface (for example, `createCheckout`, `registerNotificationUrl`, `getTransactionStatus`, and, later, `requestRefund`). Implement Pesapal first; do not spread Pesapal-specific API shapes through order components.

Proposed persistence concepts:

### Merchant payment connections

One record per workspace/provider/environment, containing provider name, country, supported currency, connection status, provider merchant identifier, IPN registration identifier, safe display metadata and encrypted credential material. Enforce uniqueness for the workspace/provider/environment combination. Keep raw secrets encrypted with authenticated encryption (AES-256-GCM or an approved managed KMS equivalent) using a key available only to server runtime. Rotation must not break transactions that are still awaiting final provider status.

### Payment attempts / ledger

A separate row for every attempt, containing workspace and order foreign keys, provider, environment, internal payment ID, unique merchant reference, provider tracking ID, amount, currency, method where confirmed by provider, normalized status, creation/expiry/verification timestamps and a minimal provider response record. Use exact decimal or integer minor-unit amounts; never floating-point math for money. Uniquely constrain provider tracking IDs and merchant references within their appropriate provider/environment scope.

Retain attempts as an append-only financial history. A retry creates a new attempt with a new unique reference; it does not overwrite a previous failed or pending transaction.

### Public payment links

Use a cryptographically random bearer token with at least 256 bits of entropy. Store only a secure hash of the token, bind it to one order and one payment attempt, set a short configurable expiry, and support revocation. Do not use sequential order IDs or customer phone numbers as checkout tokens. Public lookup must disclose only the minimum order/business data needed to pay.

### Order state

Keep order fulfilment state separate from payment state. A verified payment does not silently mark an order delivered or fulfilled. A business's confirmation and stock controls remain authoritative. The existing order lifecycle and cancellation/restock rules must be reconciled with the payment ledger before implementation.

Suggested normalized attempt states: `created`, `pending`, `completed`, `failed`, `reversed`, `expired`, `under_review`. Map provider states explicitly; unknown states remain pending/under review rather than being interpreted as success.

## 5. Pesapal API v3 integration rules

Use Pesapal's server-to-server API v3:

1. Authenticate using the connected merchant's consumer key and consumer secret. Tokens are short-lived; request or refresh them server-side as required.
2. Register the XiAV notification URL and persist the returned IPN identifier for that merchant connection.
3. Submit one hosted checkout request with a unique merchant reference, exact amount, ISO currency, description, callback URL, registered notification identifier and valid billing/contact details.
4. Redirect the customer to the provider-returned hosted checkout URL. Never construct a payment URL from untrusted client parameters.
5. On IPN/callback, validate the payload shape and locate the matching pending attempt using provider tracking ID and merchant reference. Treat the incoming event as a signal to check status, not a payment receipt.
6. Query Pesapal's Get Transaction Status endpoint from the server. Require the provider's completed status and verify transaction amount, currency, merchant reference and internal order/payment reference before changing any order state.
7. Make processing idempotent with database uniqueness and row locking. Duplicate IPNs, retries, browser refreshes and repeated status checks must not create duplicate ledger entries or double-mark money as received.
8. Record a minimal, redacted event trail for troubleshooting. Never log bearer tokens, consumer secrets, cardholder data, CVV, wallet PIN or full billing details.

Pesapal documentation:
- [API v3 overview](https://developer.pesapal.com/how-to-integrate/e-commerce/api-30-json)
- [Register IPN](https://developer.pesapal.com/how-to-integrate/e-commerce/api-30-json/registeripn)
- [Submit order request](https://developer.pesapal.com/how-to-integrate/e-commerce/api-30-json/submitorderrequest)
- [Get transaction status](https://developer.pesapal.com/how-to-integrate/e-commerce/api-30-json/gettransactionstatus)
- [Pesapal Uganda](https://www.pesapal.com/)

Verify the current endpoint paths, request fields, API versions and provider requirements against the documentation when coding. Do not copy sandbox credentials into production configuration.

## 6. Security, tenant isolation and operational safeguards

- Keep all payment provider requests on the server. No provider secret or encryption key may use a `NEXT_PUBLIC_` environment variable or be bundled into the mobile application.
- Encrypt merchant credentials at rest using an authenticated-encryption scheme with a key held outside the database. Fail closed if encryption configuration is absent or invalid.
- Apply Row Level Security to all payment tables. Every read/write must be scoped to the authenticated user's verified workspace membership; public payment access must use a narrowly scoped, expiring bearer token rather than general table access.
- Use least privilege. Only workspace owners/admins can manage connections. Public users can read one payment summary through its valid token, not list orders, payment attempts, merchant settings or credentials.
- Use server-side rate limits for payment-link creation, checkout initiation and public token lookups.
- Check amount and currency against the order snapshot at initiation and again against the provider's completed transaction. Never accept an amount, currency, merchant reference or destination account from the browser as authoritative.
- Keep order payment status in sync from the verified ledger only. A normal authenticated dashboard edit must not be able to convert an unverified provider attempt into a verified payment.
- Use idempotency keys and database uniqueness for checkout creation and notification processing.
- Do not automatically refund, release stock, fulfil, pay suppliers or send payouts based only on a model/AI suggestion. Any consequential action remains subject to explicit business permissions and existing approval rules.
- Define support procedures for delayed, duplicate, reversed, disputed and incorrectly attributed payments before the pilot.
- Refunds and partial payments require their own verified provider workflows and ledger model; do not simulate them by manually changing an order's payment status.

## 7. Release stages and acceptance criteria

### A. Sandbox foundation
- A business can save/test its sandbox merchant connection without exposing the secret.
- XiAV can create a hosted checkout using the exact confirmed order total and currency.
- A customer can reach the hosted payment page on a phone.
- Success, pending and failed transactions are normalized consistently.
- No payment status changes merely because a browser visits the callback URL.

### B. Verification and financial correctness
- A completed transaction updates the right order exactly once.
- A duplicate IPN is harmless.
- A fake/invalid IPN cannot mark an order paid.
- Mismatched amount, currency, merchant reference, order or provider tracking ID cannot mark it paid.
- Reversed and unknown provider statuses never look like completed payments.
- Public payment tokens expire, can be revoked and cannot reveal another workspace's order.
- A payment never changes stock or fulfilment state by itself.

### C. Pilot and production
- Run separate buyer and merchant accounts in the Pesapal sandbox.
- Pilot with at least three independent Ugandan businesses, each using its own merchant account.
- Confirm live merchant onboarding, production credentials, merchant fees, settlement timing, supported methods and refund/dispute responsibilities with Pesapal.
- Register and verify production IPN/callback URLs and use production-only credentials.
- Run end-to-end tests on real MTN MoMo, Airtel Money and card flows with low-value agreed transactions, refunds/reversals and settlement reconciliation.
- Launch behind a feature flag; enable only for a business whose connection passes all checks.
- Monitor payment failures, pending duration, webhook retries, mismatches and duplicate events; provide a clear manual support path.

## 8. Explicitly out of scope for the first release

- XiAV acting as merchant of record, pooled collections, split settlement or escrow.
- Automatic transfers to suppliers, riders or other businesses.
- Automatic bank/Mobile Money statement reconciliation.
- Saving card numbers or wallet PINs.
- Partial payments, instalments, subscriptions and automated refunds.
- Automatic order fulfilment after payment.
- Claims that all payment methods are available to all merchants or countries.

## 9. Current implementation boundary

The current XiAV storefront accepts an order request; the business can accept it and create a draft order. The current `record_order_payment` operation is a manual payment-status update and does not collect money.

The feature branch now contains the Pesapal API v3 adapter, server-side credential encryption, workspace-scoped merchant connections, public expiring payment links, hosted checkout pages, callback/IPN verification, payment attempt/event storage, and a server-only database function that can mark an order paid only after the provider's verified result matches the saved tracking reference, merchant reference, amount and currency. The additive payment schema has been applied to the active XiAV Supabase project. Its payment tables have RLS enabled and no browser-role policies; only the server service role receives table access and permission to execute the payment verification function.

The Vercel project already has a server-only `XIAV_PAYMENT_ENCRYPTION_KEY`. The remaining platform setup is to add the Supabase secret key (`SUPABASE_SECRET_KEY`, or legacy `SUPABASE_SERVICE_ROLE_KEY`) as a Sensitive server-only Preview and Production environment variable, deploy the code, and connect a business's Pesapal sandbox credentials from `/dashboard/payments`. Do not put either key in a `NEXT_PUBLIC_*` variable or Git. A sandbox transaction is a test against Pesapal's demo merchant; it is not a settlement to a real business. Production activation still requires each business's approved Pesapal merchant account, production credentials, production IPN registration and end-to-end live verification.
