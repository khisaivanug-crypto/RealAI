# XiAV application setup

This repository is the application foundation for XiAV. The Next.js app lives in `src/`; the existing product, architecture and roadmap documents remain in place.

## Stack

- Next.js 16 App Router and React 19
- TypeScript
- Supabase Auth and PostgreSQL
- `@supabase/ssr` for cookie-based sessions
- Tailwind CSS 4

Node.js 20.9 or newer is required by the selected Next.js release.

## Supabase environment

Copy `.env.example` to `.env.local` and provide:

- `NEXT_PUBLIC_SUPABASE_URL`: the project URL
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the project's publishable key
- `NEXT_PUBLIC_SITE_URL`: the public origin of this app; use `http://localhost:3000` locally

Only the Supabase publishable key belongs in browser-visible configuration. Never add a Supabase secret key, legacy service-role key, database password, AI provider key, or other private credential to this file or to Git.

The Supabase project used for the current foundation already contains `profiles`, `organizations`, `organization_members`, `customers`, `products`, `orders`, `order_items`, `stock_movements`, and `audit_events`. These tables have Row Level Security enabled. This app work does not recreate or modify those tables.

## Run locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. Run `npm run typecheck` and `npm run build` before deploying.

## Authentication flow

1. The user submits an email and password to a Next.js Server Action.
2. The server action calls Supabase Auth. The browser never receives a Supabase secret key.
3. Supabase SSR stores the session in cookies. The Next.js Proxy calls `auth.getClaims()` so expired sessions can be refreshed.
4. Protected server pages call `auth.getClaims()` again before rendering private data. A cookie by itself is not treated as proof of identity.
5. The dashboard queries `organization_members` and `organizations` through the signed-in user's Supabase client. Postgres Row Level Security remains the final data-access boundary.
6. Creating an organization uses the existing database policy and the existing `organizations_add_creator_owner` trigger to add the creator as owner.

Email confirmation redirects to `/auth/callback`. In Supabase Auth URL Configuration, add the local callback URL `http://localhost:3000/auth/callback` and the deployed callback URL for the production domain.

## Dashboard modules

The signed-in navigation routes to dedicated workspaces:

- `/dashboard/customers` — search and list customers; add a customer to a selected business.
- `/dashboard/inventory` — list products and calculated stock, filter products, add products (owner/admin/manager only), and record stock receipts.
- `/dashboard/orders` — create draft orders with one or more product lines, optional customer and notes; search and review orders, line items, status, payment status and totals. Fulfilment, stock reservation and payment capture are not enabled.
- `/dashboard/ai-team` — specialist agent cards and voice-first command centre.
- `/dashboard/approvals` — explains the current confirmation rules and which operations are disabled.
- `/dashboard/storefront` — owners, admins and managers can configure and publish a public product catalogue for each workspace.

The customer-facing route `/store/[slug]` is a public, mobile-friendly catalogue. It shows only active product names, categories, units, selling prices and owner-uploaded product photos for a storefront that its business has explicitly published. It does not expose product cost prices, stock movements, customer records or private orders. Customers can use the configured WhatsApp contact link to reach the business. Public checkout, customer accounts and order tracking are not enabled yet.

All private module data is fetched using the authenticated Supabase server client and scoped to the user's workspace memberships. No client-supplied organization ID is trusted for writes; server actions recheck membership and role. The app uses responsive mobile navigation so all modules can be reached from a phone.

Apply the new files in `supabase/migrations` before expecting the approval inbox, order confirmation RPCs, audit writes, public product photos or the daily cash book:

- `20261224140000_xiav_order_lifecycle_and_stock.sql`
- `20261224141000_xiav_approvals_audit_and_storefront_photos.sql`
- `20261224173000_xiav_cash_book.sql`
- `20261224190000_xiav_loop_schema.sql`
- `20261224191000_xiav_loop_public_tokens.sql`
- `20261224192000_xiav_reorder_and_receive.sql`
- `20261224193000_xiav_map_locations.sql`
- `20261224210000_xiav_preferred_locale.sql`
- `20261224223000_xiav_personalisation.sql`

Until the cash book migration is applied, confirmed orders still count as money in, but extra walk-in sales and expenses cannot be saved.

Until those migrations are applied, draft orders still save, but Confirm sale / Approvals will report that the database update is required. Creating an order still starts as a draft. Confirming a sale deducts stock in one transaction and refuses if stock is insufficient. Cancelling a confirmed order restores that stock. Recording a payment status does not collect money.

## XiAV business command centre

The signed-in dashboard exposes a voice-first command panel. The browser sends typed or recognised speech to server actions; those actions call Supabase through the signed-in user's cookie session. There is no service-role key in the browser. Replies can also be read aloud with the browser's speech-synthesis feature.

When `SUNBIRD_API_KEY` is set, XiAV can speak and hear Luganda (`lug`) and Swahili (`swa`) through Sunbird AI. The key stays on the server. Browser speech remains the fallback if the key is missing or Sunbird fails. Apply `SUNBIRD_API_KEY` only as a server environment variable.

### Read-only commands

- `Check my inventory`
- `Show my orders`
- `How many customers do I have?`
- `Give me a business summary`

Reads are limited to organisations the signed-in user belongs to. Existing RLS policies remain in force.

### Approval-gated writes

**Create a customer:** say or type a command such as:

`Add customer Jane Doe, phone 0700000000, email jane@example.com`

XiAV prepares an editable proposal. Select the target workspace if the account belongs to more than one. No row is inserted until the user presses **Confirm & create customer**. The server action rechecks the session, membership and role. Existing customer RLS allows owner, admin, manager and staff roles; viewers are blocked.

**Record received stock:** say or type:

`Receive stock 12 for Maize Flour`

XiAV matches the product against active products in the user's workspaces. If multiple products match, the user chooses the correct product and workspace. The user reviews the quantity and confirms. The server action checks the session, product visibility, membership and role, then appends a positive `purchase` stock movement with the authenticated user as `recorded_by`. This records goods already received; it does not create a purchase order or pay a supplier.

These two are the only write actions enabled in this iteration. Do not add payment, external messaging, supplier purchasing, stock reservation or other consequential automation without a separate approval and audit design.

### Create a draft order

Open `/dashboard/orders`, choose a business workspace, optionally choose an active customer, add one or more active products and quantities, then press **Create draft order**.

The server action rechecks the signed-in user's session and workspace role, then calls the existing `public.create_order` PostgreSQL function. That function is executable by the `authenticated` role only, runs as the caller (not SECURITY DEFINER), uses an empty search path, and independently checks workspace membership, active customer/product ownership, line count and quantity limits. It reads the current selling prices from the database, calculates the total server-side, and inserts the order plus all order items in the same database transaction. The UI's total is only an estimate; the database's calculated total is authoritative.

Each submission carries a UUID request key. If the client retries the same request, the function returns the existing order instead of making a duplicate. It creates a `draft` order with `unpaid` payment status. It does not deduct stock, reserve stock, send an invoice, collect payment or fulfil the order.

### Agent integration status

Command routing and product matching in this iteration are deterministic rules, not general-purpose model reasoning. A Groq or other model provider still needs a server-only API key and a separate provider integration. Never place an AI provider key in a `NEXT_PUBLIC_*` variable or commit it to Git.

## Deployment

In Vercel, add the three environment variables above to the Preview and Production environments. Set `NEXT_PUBLIC_SITE_URL` to the exact deployed origin in each environment, then redeploy. Add the matching callback URLs in Supabase Auth URL Configuration.

## Payments

See [PAYMENTS_SETUP.md](./PAYMENTS_SETUP.md) for the new merchant-owned Pesapal checkout. The payment integration requires the server-only `SUPABASE_SECRET_KEY` (or legacy `SUPABASE_SERVICE_ROLE_KEY`) and the already-provisioned `XIAV_PAYMENT_ENCRYPTION_KEY`. Neither key may be exposed through `NEXT_PUBLIC_*`, client components, mobile builds or Git. Apply the payment migrations before deploying the payment routes.

## Security boundaries

- Do not use user-editable profile metadata to make authorization decisions.
- Verify users with `getClaims()` on protected server routes and actions.
- Keep organization membership checks in the database and enforce isolation with RLS.
- Never expose secret/service-role keys in `NEXT_PUBLIC_*` variables.
- AI tools must access business data through allowlisted server-side operations. Consequential actions should require human approval.
