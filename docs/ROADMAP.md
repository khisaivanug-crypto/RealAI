# RealAI Implementation Roadmap

## Phase 0 — Foundation
- [x] Identify the initial product direction.
- [x] Record product principles and initial architecture.
- [ ] Create the application scaffold.
- [ ] Add formatting, linting, and type-check scripts.
- [ ] Add a basic test setup and contribution notes.

## Phase 1 — Business workspace
- [ ] Responsive application shell and navigation.
- [ ] Dashboard with clearly labelled empty states.
- [ ] Workspace profile and membership model.
- [ ] Authentication and protected routes.

## Phase 2 — Core operations
- [ ] Customer management.
- [ ] Product catalogue.
- [ ] Inventory movements and low-stock alerts.
- [ ] Order creation and status tracking.
- [ ] Search, filtering, and export.

## Phase 3 — Trusted AI assistant
- [ ] Server-side model-provider adapter.
- [ ] Workspace-scoped retrieval.
- [ ] Read-only questions over authorised business data.
- [ ] Suggested actions with explanations.
- [ ] Approval workflow and audit events for writes.

## Phase 4 — Integrations and field validation
- [ ] Interview and test with real businesses.
- [ ] Prioritise integrations based on evidence.
- [ ] Add messaging and payment reconciliation only with appropriate permissions and safeguards.
- [ ] Measure reliability, usefulness, and willingness to pay.

## Phase 5 — Demand-driven Trade Network
- [x] Business network profiles with explicit opt-in publication.
- [x] Supply listings linked to business product records.
- [x] Customer demand requests with quantity, budget and destination.
- [x] Deterministic matching based on product/category, quantity, price and location.
- [x] Matched supplier inbox and quotation submission.
- [x] Buyer match results and quotation comparison.
- [ ] Add a live end-to-end test with separate buyer and supplier accounts.
- [ ] Add explicit contact-sharing consent and in-platform notifications.
- [ ] Validate supplier stock and quotation freshness before order creation.
- [ ] Add transaction, delivery and payment integrations only after trust and approval controls are proven.
- [ ] Research and validate the first wholesale/agricultural product categories with real Ugandan businesses.

## Phase 6 — Secure Merchant Payments (Uganda first)
- [ ] Confirm Pesapal merchant onboarding, supported payment methods, settlement terms and fees with pilot businesses.
- [x] Implement the Pesapal API v3 adapter for authentication, IPN registration, hosted checkout and transaction-status lookups.
- [x] Add a per-business Payments workspace to connect, disable and separate sandbox/live merchant accounts. End-to-end merchant onboarding is still pending.
- [x] Encrypt merchant credentials server-side; keep encryption and Supabase secret keys out of browsers and mobile clients.
- [x] Add workspace-scoped payment attempts, hashed high-entropy payment-link tokens, provider references and an immutable event/audit trail.
- [x] Let authorised staff create a time-limited payment link only for a confirmed, unpaid order with a fixed database amount and currency.
- [x] Add the mobile-first customer payment page and redirect customers to Pesapal's hosted checkout. Actual payment methods shown depend on the merchant's enabled account.
- [x] Verify payment status server-to-server; never trust browser redirects or IPN payloads as proof of payment.
- [x] Update an order to paid only after provider reference, tracking ID, amount and currency checks pass; preserve newer order states when late or duplicate notifications arrive.
- [x] Make callbacks and retries idempotent; handle pending, failed, reversed, duplicate and late notifications without allowing a second active charge attempt.
- [x] Add business payment activity, verified status refresh and recovery/re-sharing for unused or in-flight payment links.
- [ ] Add a customer-facing payment receipt and operational refund workflow. Refunds are not enabled by this implementation.
- [ ] Run Pesapal sandbox tests for success, failure, pending Mobile Money, duplicate callback, spoofed callback, amount/currency mismatch, expired link, tenant isolation and cancellation.
- [ ] Pilot with separate merchant accounts and real business owners before enabling production checkout broadly.
- [ ] Publish live payments only after production credentials, webhook verification, merchant settlement and end-to-end tests are confirmed.

Payment milestone scope and safeguards: `docs/PAYMENTS_MILESTONE.md`.
Payment environment setup: `docs/PAYMENTS_SETUP.md`.

Payment milestone scope and safeguards: `docs/PAYMENTS_MILESTONE.md`.

## Working rule

Each milestone should be small enough to test. Do not mark a task complete until its implementation and verification evidence exist.
