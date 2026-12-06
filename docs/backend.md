# ÇOMÜ CampusPass backend

Next.js App Router + Supabase PostgreSQL + Solana Bubblegum V2 compressed NFT.
Frontend files are maintained separately; this backend does not require changing
wallet adapters or redesigning the UI.

## Setup

1. `npm ci` (Node 22 or newer).
2. Copy `.env.example` to `.env.local` and fill the server credentials. Keep the
   existing `.env.local` if it already contains credentials.
3. Apply `supabase/migrations/20261127200639_backend_completion.sql` to the app's
   Supabase project using its SQL Editor, or the linked Supabase CLI migration
   workflow. The migration supports an empty database and the existing seven
   tables. It adds uniqueness, RLS, mint jobs, and service-only transactional RPCs.
   Duplicate legacy data causes a rollback; it is never deleted automatically.
   Existing single-column status checks retain their legacy values and also
   permit the final `minted` status used by this backend.
4. `JWT_SECRET`: at least 32 characters; generate one with
   `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
   `MINT_SECRET_KEY`: JSON array of 64 byte values, server-only. Do not reuse a
   funded mainnet wallet for development.
5. `SOLANA_RPC_URL` and `MERKLE_TREE_ADDRESS` must be on the same network. The
   current frontend uses **Devnet**. Use an existing Bubblegum V2 tree delegated
   to the mint signer, or run `npm run create-tree` once with a funded Devnet
   signer. This command submits a real tree-creation transaction; save its printed
   tree address in `.env.local`. Restart the server after changing configuration.
6. Assign users' `admin` / `sponsor` roles and `clubs.admin_id` through trusted
   database administration. Public registration always defaults to `student`;
   there is no public role-escalation endpoint.
7. `npm run dev`.

`SUPABASE_SERVICE_ROLE_KEY`, JWT secrets, RPC credentials, and mint keys must never
be prefixed `NEXT_PUBLIC_`. Database access is server-only. Custom wallet JWTs
are validated by Next.js, not Supabase Auth; `anon` / `authenticated` cannot read
or mutate these tables or call the backend RPCs. Service-role functions use
`SECURITY INVOKER` with a fixed search path.

## Checks

- `npm run test:backend`: route tests, signature/JWT checks, mint recovery tests,
  and real PostgreSQL engine tests using in-memory PGlite. No live DB writes or
  blockchain transactions are made by the test suite.
- `npm run lint:backend`
- `npm run check:backend`: read-only environment/migration readiness check. It
  reports variable names and missing schema objects, never credential values.
  `supabase/verify_backend.sql` provides additional SQL Editor checks for indexes,
  RLS, defaults, and RPC privileges after migration.
- `npm run typecheck:backend`: checks API and server helpers independently of
  generated `.next` duplicates and unrelated frontend lint errors.
- `.github/workflows/backend.yml` runs those checks on push / pull request.
- `npm run build` validates the full application, including frontend code.

The tests mock RPC/network responses; they do not prove that a configured tree,
funded signer, or production deployment works. Validate these on Devnet before
release. The README is configuration guidance, not a claim that a migration or
on-chain transaction has already been performed.

## API and frontend handoff

All authenticated calls use the same-origin `campuspass_session` HTTP-only cookie.
All JSON API responses below use `Cache-Control: no-store`. Failed requests return
`{ success: false, message }` and an appropriate non-2xx status. Do not replace
failures with demo data or assume an HTTP 202 means a successful mint.

### Login / logout

- `POST /api/auth/nonce` `{ wallet_address }` → `{ nonce, message, expires_at }`.
  Sign the returned message with the connected wallet.
- `POST /api/users` `{ wallet_address, nonce, signature: number[] }` verifies the
  signature and consumes the unexpired nonce once, then sets the session cookie.
- `GET /api/auth/me` returns the authenticated user.
- `PATCH /api/users` `{ name }` changes only the session user's display name.
- `POST /api/auth/logout` expires the cookie and returns `{ success: true }`.
  Frontend must call it on wallet disconnect/account change and require a fresh
  signed login for another account. Clearing local React state alone is not logout.

Nonce issuance is transactionally limited to 5 per wallet/minute and 300 globally
per minute. `TRUST_PROXY=true` additionally enables 30/minute per HMAC-hashed
source from `x-forwarded-for`; use only behind a proxy that overwrites the header.
Expired nonces older than one day are removed during issuance, without removing
recent history used for rate limiting.

### Clubs, events, and QR

- `GET /api/clubs` (admin): own `{ clubs: [{ id, name }] }` for the club picker.
- `GET /api/badges/catalog`: available `{ badges: [{ badge_key, metadata_uri }] }`.
- `GET /api/events`: public event list, including `club_id`, `badge_key`, without
  QR secrets.
- `POST /api/events` (admin): `{ title, description?, event_date, club_id?, badge_key? }`.
  `event_date` must contain a timezone and be in the future. Use a `datetime-local`
  field and send `new Date(value).toISOString()`. `club_id` is required when the
  admin manages multiple clubs. `badge_key` is optional for compatibility; an
  unmapped event cannot mint until assigned a catalog key.
- `PATCH /api/events` (owning admin): `{ event_id, badge_key }` sets the badge.
  Badge assignment is frozen once attendance exists. One initial assignment is
  allowed for a legacy unmapped event whose attendance is still pending and has
  no mint job, asset, or transaction.
- `DELETE /api/events?id=UUID` (owning admin): refuses events already open for
  attendance or with attendance records.
- `GET /api/events/qr?event=UUID` (owning admin): `{ claim_path }` including `event`,
  `name`, `token`. Show a QR only on a successful API response. Clear the old QR
  when selection changes; cancel stale requests. The scanner must accept only
  this application's origin and `/claim` path with valid `event` and `token`.

### Attendance → claim → badges

- `POST /api/attendance` (student): `{ event_id, qr_token }` creates attendance
  from 15 minutes before until 2 hours after the event. Duplicate attendance is
  HTTP 409. Role, token, time and uniqueness are checked in the database transaction.
- `POST /api/claim` (student): `{ event_id, qr_token, retry_failed?: boolean }`.
  It can create attendance itself, so calling `/api/attendance` first is optional.
  `eventId`, `qrToken`, and `token` aliases are supported. If `walletAddress` is supplied it
  must match the signed-in wallet; the backend derives the recipient from the
  session. Existing attendance permits later claim/retry without another QR.
- HTTP **202**: `{ success: false, processing: true, mint_status, txSignature }`.
  Wait for `Retry-After` (3 seconds), then POST the same claim again. Do not show
  the “badge sent” screen yet.
- HTTP **200**: `{ success: true, processing: false, mint_status: 'confirmed',
  txSignature, assetId }`. Only returned after finalized chain success and an
  atomic database update. Repeated completed claims return the same result.
- HTTP **409** for a finalized failure: the owner may explicitly retry with
  `retry_failed: true`. The backend independently rechecks the finalized failure
  before atomically archiving the old signature and preparing another attempt.
- `GET /api/badges?wallet=ADDRESS&offset=0`: `{ badges, next_offset, source }`.
  Each entry contains `id`, `title`, `image_url` (metadata URI compatible with
  `/api/badge-image`), `claimed_at`, `tx_signature`, `asset_id`. Follow pagination;
  page size is 100. Only confirmed mint jobs are listed.

This list records **badges earned/issued by this application**, not all assets
currently owned by a wallet. It does not use a DAS indexer and does not track
later transfers/burns. Sponsor eligibility uses the same earned-badge definition;
external NFTs cannot inflate the count.

The claim UI must read the QR `token`, authenticate before claiming, and reset
claim/result state when account or event changes. A tokenless public event link
is a detail link; it is not proof of attendance.

### Rewards / coupons

- `GET /api/rewards`: open campaigns; `?mine=true` requires a sponsor and returns
  that sponsor's campaigns, including closed ones.
- `POST /api/rewards` (sponsor): `{ title, description?, required_badges: 1..10000,
  expires_at?: ISODate }`. Ownership comes from the session.
- `PATCH /api/rewards` (owning sponsor): `{ reward_id, active: boolean }`.
- `POST /api/rewards/eligibility` (owning sponsor): `{ reward_id, wallet_address }`
  → `{ eligible, badgeCount, required_badges, coupon_status, basis }`.
  Frontend must actually branch on `eligible`; errors and zero badges are never
  automatic approval. This endpoint checks eligibility; it does not redeem a coupon.
- `POST /api/coupons` (student): `{ reward_id }`. The server checks confirmed
  earned badges and campaign availability, then issues one unpredictable coupon
  per user/campaign. Repeated calls return the same coupon, including its used
  status; they never grant another entitlement.
- `GET /api/coupons` (student): own coupons.
- `POST /api/coupons/redeem` (owning sponsor): `{ code }`. Consumes the coupon
  atomically, records `used_at` / `used_by`, and rejects a second redemption
  with HTTP 409. A sponsor cannot consume another sponsor's coupons.

## Mint recovery and legacy data

Before broadcasting, a lease-protected worker persists the signed bytes,
signature, RPC URL, tree and blockhash expiry. Concurrent requests cannot prepare
two transactions. Retries of a broadcast reuse identical bytes/signature, including
after process crashes. A stale preparer cannot replace a newer lease's transaction.
A failed preparation may retry because nothing has been broadcast. A finalized
chain error can retry only after explicit `retry_failed` and independent verification.

An expired transaction missing from RPC history becomes `review_required` (HTTP
409); absence is not proof that the mint failed. An operator must investigate
that saved signature on its recorded network. Re-POSTing the claim can reconcile
a later-visible finalized success; it will never create a replacement transaction
for an ambiguous result. Do not manually clear a signature to “unstick” a claim.
Legacy attendance with an existing mint status/signature/asset but no job is
blocked from a second mint and requires verified migration/reconciliation.


## Multiple club administrators

Apply `supabase/migrations/20261127214121_club_admin_memberships.sql` after the
initial backend migration. It preserves `clubs.admin_id` as the club owner,
backfills owners into `club_admins`, and allows any explicitly assigned management
team member to create/delete events, assign badges, and access QR tokens for that
club. A global admin without club membership cannot manage the club.

- `GET /api/clubs` returns all clubs managed by the current administrator, including
  membership-based access. Use this source for frontend authorization hints.
- `GET /api/events?managed=true` (admin) returns only events in the user's clubs.
  The unfiltered public event listing remains available for students.
- `GET /api/clubs/admins?club_id=UUID` lists the team for club administrators.
- `POST /api/clubs/admins` with `{ club_id, wallet_address }` adds a registered
  user; **only the club owner** may do this. A student becomes an application admin
  in the same transaction. Sponsor accounts are rejected rather than silently
  changing their role.
- `DELETE /api/clubs/admins` with the same JSON body removes a team member;
  only the owner can remove members, and the owner cannot remove themselves.
  Other club memberships remain intact. The user's global admin role is retained,
  but it does not grant access to the removed club.

Do not gate QR access by comparing `club.admin_id` with the current user in the
frontend: that field identifies the owner, not the whole management team. Use the
managed clubs endpoint; the server enforces membership on every action. Refresh
`/api/auth/me` after granting a role. Only explicitly selected wallets should be
added; never add all globally registered admins to every club automatically.


## Devnet deposits, refunds and no-show distribution

This demo uses a separate **server custody wallet**, not an escrow smart contract.
Only Solana Devnet is supported: every payment/payout connection verifies the
Devnet genesis hash. Never fund this wallet with mainnet SOL. Keep its key and
original RPC configuration available until all deposits have been resolved.

Apply migrations in filename order, including
`20261127214121_club_admin_memberships.sql` and
`20261127231007_devnet_deposits.sql`. Existing events stay free (`deposit_lamports=0`);
new events created through the API require **500,000,000 lamports (0.5 Devnet SOL)**.
Add a separate 64-byte JSON keypair as `DEPOSIT_SECRET_KEY` in `.env.local`.
It must differ from `MINT_SECRET_KEY`; never commit or expose either key.
Fund the custody wallet with free Devnet SOL for network fees (at least 0.01 SOL
before collecting deposits). Students need only 0.5 Devnet SOL. The custody wallet sponsors the incoming fee.
Outgoing fees are paid separately by custody, never deducted from refunds/bonuses.

Authenticated API contracts:

| Endpoint | Role and input | Result |
| --- | --- | --- |
| `POST /api/rsvp` | student; `{event_id}` | Own deposit plus exact unsigned legacy transaction; sign with wallet `signTransaction` only. |
| `POST /api/rsvp/confirm` | student; `{deposit_id,signed_transaction}` (base64) | Verifies the student partial signature and stored proposal, adds custody fee-payer signature, binds before broadcast; 202 pending or 200 finalized. |
| `GET /api/rsvp?event=UUID` | student | Own deposit and sanitized refund/bonus jobs; also reconciles submitted payments. Poll every 5 seconds. |
| `POST /api/rsvp/refund` | student; `{event_id}` | Advances own refund only after verified paid attendance; 202 until finalized. |
| `POST /api/deposits/reconcile` | event club administrator; `{event_id}` | Reconciles at most 10 incoming payments and 10 payouts per call. Repeat while work remains. |
| `POST /api/events/distribute` | event club administrator; `{event_id}` | Freezes allocation after attendance closes (event time + 2 hours); advances at most 10 bonus jobs per call. |

QR attendance requires a finalized deposit for paid events. The attendance
transaction queues the full 0.5 SOL refund exactly once, **before mint completion**.
Claim/attendance APIs attempt the payout immediately; a mint failure does not
cancel that refund. The claim page polls pending refunds. No-show deposits are
split equally among attendees with finalized paid registration. Integer lamport
remainders go in deterministic wallet/user order, so the entire pool is allocated.
No attendees means funds remain held for operator review. Unresolved incoming
payments block allocation. Repeat allocation calls do not create new jobs.

`success:true` on distribution means allocation was created/reused, **not that all
transfers finalized**. Inspect individual payout states. Claim/polling and admin
reconciliation still work immediately. The durable background worker described
below can also advance these jobs after its production scheduler is activated.
A club admin still explicitly starts distribution; the worker never allocates
a no-show pool on its own.

Signed bytes and signatures are stored before any broadcast. Retries resend the
same transaction. Expired ambiguous signatures become `review_required`; finalized
failures become `failed`. Neither creates an automatic replacement transfer.
Investigate the saved signature with an independent Devnet RPC/explorer before
any manual recovery; never reset these rows just because a request timed out.
This follows Solana's [transaction retry guidance](https://solana.com/developers/cookbook/transactions/retry).
Only sanitized job data is returned; RPC credentials and signed transaction bytes
remain service-only behind RLS. Live wallet signing/chain transfers are a separate
verification step from the automated PostgreSQL, signature and payout tests.

Payment proposals include an explicit compute limit and priority fee so Phantom
keeps the stored transaction message unchanged when signing (see [Phantom priority
fees](https://github.com/phantom/docs/blob/master/development-powertools/solana-priority-fees.md)).
Older unsigned proposals without those instructions are refreshed before signing;
exact message matching remains enforced by the backend.

### Verified Devnet run (2026-11-28, Europe/Istanbul)

Event `190b0a75-5b2d-44b9-bc9c-d35ea6f2c51a`: the student signed a 500,000,000
lamport deposit in Phantom; the backend finalized it, QR attendance queued the
refund, and a separate finalized transfer returned exactly 500,000,000 lamports
to the same student. Student and custody each paid a 5,100 lamport network fee.
The cNFT mint also finalized. No-show distribution is covered by PostgreSQL tests
(including exact remainder allocation and repeat-call protection); it has not yet
been exercised with a live multi-student no-show pool.

### Sponsored deposit fees

New payment proposals name the custody wallet as fee payer and the student as SOL
sender. The browser collects the student's partial signature and serializes with
`requireAllSignatures:false`. The backend verifies the authenticated owner, exact
stored proposal and student signature before co-signing with custody. It persists
the fully signed transaction before broadcasting and never returns the custody
signature/raw signed payment to the client. Retries reconcile the same saved
payment. Pending old student-paid proposals are refreshed; already submitted or
confirmed old payments keep their original signature and fee history.

The student pays no transaction fee in this new flow: deposit outflow is exactly
0.5 SOL, and verified attendance returns exactly 0.5 SOL. All deposit, refund and
bonus network fees come from custody's additional operating balance. The club
must fund that balance separately; student principal remains refundable in full.
Custody is the fee payer for now, not each club president's Phantom wallet. A
per-club sponsor wallet would require separate club-specific configuration and
signing; never collect presidents' private keys in the frontend.

Reference: [Solana fee sponsorship and partial signing](https://solana.com/docs/payments/send-payments/payment-processing/fee-abstraction).


### Readable coupon codes

New coupons use `CP-XXXX-XXXX-XX`: ten cryptographically random characters from
32 symbols (50 bits), excluding 0/O and 1/I. The database unique index prevents
duplicates; generation retries at most three times on collisions. Sponsor redeem
accepts lowercase or omitted separators and normalizes to the stored format.
Existing 48-character hex codes remain redeemable; requesting an existing coupon
returns that original coupon. Codes are not converted or reissued automatically.
Eligibility, reward ownership, campaign expiry and single-use checks are unchanged.


### Spendable badge credits (frontend integration)

Apply `20261128110020_coupon_badge_spending.sql` after the existing migrations.
Physical cNFTs stay in the collection. Each new coupon consumes `required_badges`
credits and saves that price in `coupons.badge_cost`. Issuance locks the student
row before checking confirmed app-issued mints minus all coupon costs; different
simultaneous reward requests cannot spend the same credit twice. Reissuing the
same coupon consumes nothing further. A redeemed/expired coupon still counts as
spent; there is no automatic credit refund. Campaign price edits affect only new
coupons. Existing coupons are backfilled once using the campaign's current price;
historical prices were not previously recorded and cannot be reconstructed.
Already overspent historical balances are shown as zero available; coupons and
NFTs are retained. `GET /api/coupons` includes `badge_cost` and a `balance` object
with `total`, `spent` and `available`. Sponsor eligibility also checks this balance
(or accepts an existing unused coupon). Collection count remains the total NFT
count. The frontend uses saved costs, including coupons from closed campaigns.


### RPC history-query throttling recovery

Deposit, refund and mint confirmation read finalized `getTransaction` receipts,
not the provider's independently throttled history-status endpoint. Read errors
preserve the signed job and return processing; they are never interpreted as an
absent transaction or a successful payment. Receipt metadata must include `err`.
A student signature whose proposal already expired is rejected before custody
co-signing/binding so the student can request a fresh unsigned proposal.

Expired *bound* payments still require operator review. For the Coffee Talk test
incident, two unlanded attempts were backed up privately and reset with signature-
matched updates only after verifying: no finalized transaction receipt, an invalid
blockhash beyond its last valid height, and absence from the treasury's complete
finalized transaction history. No transfers were sent during that repair; the
confirmed payment was left intact. Never clear an ambiguous payment just because
one RPC request timed out, and never create a new signature for a confirmed job.


RPC connections are reused per endpoint across deposit/refund routes, rather than
creating a fresh keep-alive pool on every poll. Concurrent Devnet genesis checks
are coalesced and revalidated once per minute. The SDK's rapid automatic 429
retries are disabled; rate-limited clients enforce a five-second cooldown and
return a sanitized HTTP 503 with `Retry-After` instead of exposing raw provider
errors. Custody balance is read once per preparation. Read-only mint clients are
also reused. Signed transaction persistence and no-duplicate-transfer rules remain
unchanged. After changing this code in development, restart the dev server to
release keep-alive pools created by older modules.

### Private Devnet RPC and wallet balances

Set `SOLANA_RPC_URL` in `.env.local` to your provider's **Devnet** HTTPS endpoint,
then restart `npm run dev`. Never commit that URL or prefix it with `NEXT_PUBLIC_`.
Each developer must configure their own local environment; Git does not carry it.
The shared public Devnet endpoint in `.env.example` is a development fallback,
not a guarantee against provider throttling. All configured mint/tree settings
must remain on Devnet. Existing submitted jobs retain their original RPC URL for audit. Processing uses
the currently configured RPC (with a verified Devnet genesis), falling back to the
recorded URL only when no current endpoint is configured. Signed transactions,
signatures, amounts and expiry heights remain unchanged during provider rotation.

The claim page reads `/api/wallet/balance`, not a credential-bearing browser RPC.
This authenticated, read-only endpoint only accepts the signed-in wallet. It
coalesces requests and caches successful balances for 15 seconds (bounded to 512
entries per process). Failed reads are not cached as zero. The UI clears outdated
balances, ignores responses for a previous wallet, and offers a manual retry.
Existing RPC connection reuse and rate-limit cooldown also apply to balance reads.
A free provider plan still has quotas; monitor usage when scaling beyond tests.

### Rewards restricted to a badge

Apply `supabase/migrations/20261128122657_reward_required_badge.sql` before
running this version. `rewards.required_badge_key` is nullable: omitted/null keeps
existing general rewards. `POST /api/rewards` accepts an exact key from
`badges.json` (case and spaces matter); unknown/empty keys return HTTP 400.
Example: `{ "title": "Coffee discount", "required_badges": 1,
"required_badge_key": "CoffeeTalk" }`.

`GET /api/rewards` and `?mine=true` include `required_badge_key`. Students can
request `GET /api/rewards?eligibility=true` to additionally receive
`has_required_badge` per reward. This flag covers only the specific badge gate;
active/expiry, remaining credit cost and existing coupon status still apply.
`POST /api/rewards/eligibility` includes the key/flag in its existing sponsor-only
eligibility result. An already issued unused coupon remains valid.

`POST /api/coupons` keeps its existing request shape (`reward_id`). The database
checks the specific badge inside the same locked transaction as credit spending.
Missing ownership returns HTTP 403 with `code: "REQUIRED_BADGE_MISSING"` and a
Turkish message. Pending/failed mint jobs and attendance alone do not qualify.
Already issued coupons are returned idempotently without spending again.

Ownership means a confirmed app-issued mint linked through attendance to an event
with that exact badge key, consistent with existing badge-credit accounting.
It does not query current on-chain holders or arbitrary external NFTs. Any event
using the same key qualifies; this is a badge restriction, not an event-ID filter.
The badge condition does not add an extra credit charge or burn the NFT.
Frontend form/selectors/cards are intentionally left for the frontend developer.

Mint reconciliation also uses the currently configured RPC, with the job's saved
endpoint as fallback, so rotating a provider covers already signed mint jobs.
For the friend's Coffee Talk incident, the confirmed deposit was preserved. The
expired refund and mint were backed up and reset with state/signature-matched
updates only after finalized receipts were absent, blockhashes were invalid,
heights exceeded expiry, and the complete finalized fee-payer histories excluded
the signatures. Mint attempt evidence was retained in `failed_attempts`; full
private backups preserve both original signed jobs. No replacement was sent by
the repair. Normal claim/refund requests drive the retried jobs.

### Persistent badge catalog

`GET /api/badges/catalog` is public and returns `{success:true,badges:[...]}` from
`public.badge_catalog`, including legacy badges and new records. `POST` requires
an existing signed-in **admin** session; student/sponsor sessions receive 403,
and unauthenticated callers receive 401.

```json
{
  "badge_key": "ai_summit_2026",
  "image_url": "https://example.com/badge.png",
  "tr_title": "Yapay Zeka Zirvesi",
  "en_title": "AI Summit",
  "tr_desc": "Etkinlik katılım rozeti",
  "en_desc": "Event attendance badge"
}
```

POST returns **201** `{success:true,badge:{badge_key,image_url,metadata_uri,
tr_title,en_title,tr_desc,en_desc,created_at}}`. New keys must match
`^[a-z][a-z0-9_]{0,63}$`; duplicate keys return **409**, including concurrent
creation. Legacy Unicode/mixed-case keys remain valid for existing assignments.
Titles are limited to 150 characters, descriptions to 2000.

Send `image_url`, `metadata_uri`, or both. These are distinct: `image_url` points
to an image; `metadata_uri` points to an NFT metadata JSON document. HTTPS and
IPFS are accepted. External metadata is not fetched or rewritten by this API;
the administrator must provide a valid public JSON document with an `image`.
A supplied metadata URI is limited to 200 UTF-8 bytes for NFT compatibility.
When only an image is supplied, the API generates multilingual metadata JSON
in the public `badge-assets` Storage bucket. Base64 data URLs are accepted only
in `image_url` (PNG/JPEG/WebP/GIF, maximum 2 MiB) and uploaded to Storage; the
database contains the resulting public URL, never the base64 body. Total JSON
request size is limited to 3 MiB. Storage uploads require only the server's
existing service-role credentials; clients have no direct upload policy.

The frontend should display `badge.image_url` directly for new image-backed
records. The existing `/api/badge-image` resolver intentionally supports only
the configured Pinata/IPFS gateway; do not route arbitrary Storage/HTTPS URLs
through it or broaden its allowlist to arbitrary hosts. Metadata-only records
can have `image_url:null`; use the existing badge placeholder if necessary.
Use server-returned localized fields for titles/descriptions and refresh GET
after creation. Previously saved localStorage badges are not auto-imported.

`POST/PATCH /api/events`, reward badge requirements, and `/api/claim` all resolve
new keys through the persisted catalog. Mint jobs save the resolved metadata
URI as before. Frontend integration is separate: the existing localStorage
creation form is deliberately unchanged.

Schema and Storage bucket: `supabase/migrations/20261129123955_persistent_badge_catalog.sql`.
The SQL was applied to the existing CampusPass project through SQL Editor
(the project currently has no Supabase migration-history table). Do not replay
it on that database; use the migration file for new environments or reconcile
migration history before adopting CLI migration deployment.

### Universities and university clubs

Public read endpoints (no login required):

- `GET /api/universities` → `{success:true,universities:[...]}`.
- `GET /api/universities/comu` or `GET /api/universities/<uuid>` →
  `{success:true,university:{...}}`.

Each university contains `id` (UUID), `slug`, `short_name`, `name_tr`, `name_en`,
`city`, `desc_tr`, `desc_en`, nullable `accent_color`, and `clubs`.
Each club contains its existing UUID `id`, `name_tr`, `name_en`, `desc_tr`,
`desc_en`. Missing localized club names fall back to the existing `clubs.name`.
Private owner IDs and wallet addresses are not part of these responses.

Only universities with `is_active=true` are returned. Only their active clubs
are embedded. An active university with no active clubs remains visible with
`clubs:[]`. An unknown/inactive university or invalid identifier returns 404.
Database failures return 500, not a successful empty list. Responses use
`Cache-Control: no-store`, so refreshed requests see newly activated records.

Frontend integration:

- Replace `UNIVERSITIES_DATA` with the list response's `universities` array.
- Use `university.slug` for `/universities/[id]` links (e.g. `/universities/comu`).
- Request the detail endpoint using the route parameter, handling loading,
  errors and 404 separately.
- Map snake_case API fields to the existing camelCase component types, or
  update the component types. `id` is now a UUID; it is not the URL slug.
- Preserve the returned club UUID when setting `selectedClubId`; it matches
  existing `events.club_id`, unlike the former example IDs.
- No `memberCount` is fabricated. There is no student club-membership model.

Schema: `supabase/migrations/20261129140722_universities_catalog.sql`.
New universities default to inactive. `clubs.university_id` is nullable for
unassigned legacy clubs and uses a restricted foreign key with an index.
Existing `clubs.name`, event links, administrator memberships and IDs remain
unchanged. Only the verified existing Mühendishane club is linked to ÇOMÜ;
AGÜ/İTÜ/ODTÜ and other example clubs are not seeded as real registrations.
Future registrations require a real university row, explicit activation and
club assignment. Until platform-administrator authorization is implemented,
registration/activation stays in the trusted database administration workflow.
POST is deliberately not exposed to ordinary club administrators (405).

The existing frontend mock file/pages are unchanged for the frontend owner to
connect. The SQL migration is applied to CampusPass via SQL Editor, matching
the project's existing manual deployment workflow; do not replay it there.

### Durable background processing (step 1)

Migration: `supabase/migrations/20261129150809_background_processing_queue.sql`.
This migration was applied to the existing CampusPass database via SQL Editor;
do not replay it there. New environments must apply it in migration order.
The `background_work` table is a durable scheduling layer over the existing
mint/deposit/payout state machines; it does not create replacement transactions.
Verified attendance now inserts the mint job transactionally, using the catalog
metadata, along with the existing full-refund enqueueing. Closing a tab after
QR verification cannot lose either job. Existing historical attendance without
a mint job is deliberately not backfilled; an operator must validate it first.

Source insert/state triggers queue signed incoming deposits, mint jobs, and
refund/bonus payouts. Unsigned deposit intents require the student's signature
and are never sent by the worker. Previously persisted jobs are backfilled.
`confirmed` sources are done; `failed`/`review_required` sources pause for human
review. Only the existing verified-finalized-failure reset path may requeue a
failed mint. The worker never passes `retry_failed=true`, resets a payout, or
starts no-show allocation automatically.

`GET` or `POST /api/internal/jobs` accepts only
`Authorization: Bearer <CRON_SECRET>`. The secret must have at least 32 random
characters and stay server-only. Student/admin session cookies cannot authorize
it. Set `BACKGROUND_JOBS_ENABLED=true` only after deployment/configuration;
otherwise the handler returns 503. Invalid credentials return 401. Responses
contain only aggregate counts and use `Cache-Control: no-store`.

Automatic minting verifies the Devnet connection before signing.
Each call claims up to 10 jobs, one at a time, with a 40-second batch budget and
a 60-second Vercel maximum duration. SQL claims use `FOR UPDATE SKIP LOCKED`,
two-minute leases and unique lease tokens. Overlapping invocations cannot claim
the same live queue lease. A terminated function's lease expires so another
invocation can resume. Late workers cannot overwrite a newer worker's result.
Existing source leases and persisted signed bytes/signatures remain the final
protection against duplicate broadcasts/mints/payouts. A source transition to
confirmed or review also invalidates its queue lease atomically.

Unfinished confirmations are rescheduled after 10 seconds; transient exceptions
back off 15/30/60/120/240/300 seconds (then stay capped at 300). The scheduler's
actual interval sets the minimum effective polling frequency. A source that
fails/turns ambiguous or an unsafe 409 pauses as `needs_review`; never reset it
just because RPC history is unavailable. Queue rows store safe result codes,
not RPC URLs, signed bytes, wallet addresses or raw exception text.

Production activation for `https://comu-badge-app.vercel.app`:

1. Verify the migration on the SAME database used by Vercel (already applied
   to CampusPass during this change). For new databases, apply it first. It is additive;
   it preserves existing transaction bytes, signatures, IDs and mint state.
2. Deploy this backend code to the Vercel production branch. As initially
   inspected, production did not yet expose `/api/universities` (404), so the
   backend branch must be integrated before enabling the new scheduler.
3. Generate a separate random `CRON_SECRET` of at least 32 characters. Add it
   to Vercel **Production** environment variables; set
   `BACKGROUND_JOBS_ENABLED=true` and redeploy. Do not reuse JWT_SECRET or a
   wallet private key. Do not put the value in Git, chat or NEXT_PUBLIC_*.
4. Save the SAME value through Supabase Vault as
   `campus_background_cron_secret`. Only trusted operators should read Vault.
5. Verify unauthenticated GET to `/api/internal/jobs` returns 401 and an
   authenticated request succeeds. This call actually advances queued work;
   choose the correct Devnet project and check the queue first.
6. Apply `supabase/schedules/background_jobs.sql` in SQL Editor. It installs
   pg_cron/pg_net if needed and schedules one authenticated request per minute.
   The secret is read from Vault at execution time, never embedded in the job
   command or URL. A missing Vault secret stops installation. This avoids any
   dependency on the Vercel Cron plan. Do not schedule a second timer as well.
7. Verify `cron.job`, `cron.job_run_details`, HTTP response statuses in
   `net._http_response`, and `background_work.last_attempt_at/status`. A success
   in the SQL cron log only proves HTTP enqueueing, not HTTP/payment success.

Do not claim the worker is live until steps 2–7 are verified. Production secrets
and scheduling are deployment configuration, not enabled by committing this code.
No Vercel plan upgrade or new paid service is required by this implementation;
normal provider invocation/RPC/Storage usage limits still apply.

Pause by setting `BACKGROUND_JOBS_ENABLED=false` and redeploying, or disable
`campus-background-worker` in Supabase Cron. Pending work remains durable.
The scheduler SQL includes a pause example. To rotate the credential, update
Vercel and Vault together; authentication failures leave queued work intact.

Read-only inspection (trusted database admin):

```sql
select kind,status,count(*) from public.background_work group by kind,status;
select id,kind,status,attempts,next_run_at,lease_until,last_code,last_attempt_at
from public.background_work where status <> 'done' order by next_run_at,id;
```

#### Local scheduler (temporary alternative to Vercel)

The local scheduler calls the SAME authenticated worker endpoint. It runs as a
detached Node process, independent of browser tabs, and does not replace the
production Supabase Cron configuration.

Set `BACKGROUND_JOBS_ENABLED=true` in `.env.local`, keep the generated
`CRON_SECRET` server-only, and run the local Next.js backend on port 3000.
Then use:

```sh
npm run worker:local   # start once; a second start reuses the running worker
npm run worker:status # last heartbeat and aggregate result
npm run worker:stop   # stop after the current request finishes
npm run worker:once   # optional single manual pass
```

By default the scheduler waits 30 seconds AFTER each completed call. It never
starts overlapping requests in the same process. The database leases remain the
cross-process duplicate protection. Network failures and a stopped/paused
backend are logged with safe codes and retried on the next tick. Redirects are
not followed. The worker URL must be a loopback HTTP URL with the exact
`/api/internal/jobs` path; an external destination cannot receive the secret.

Optional local settings: `LOCAL_WORKER_URL` (default
`http://127.0.0.1:3000/api/internal/jobs`) and `LOCAL_WORKER_INTERVAL_MS`
(5000–300000, default 30000). Change these by stopping/restarting the worker.
The secret is inherited/read from local environment, never passed in command
arguments or written into logs. Runtime files live in ignored `.local-worker/`:
`pid.json`, `status.json`, `worker.log`. The process lock identifies the exact
script and instance before sending a stop signal, avoiding unrelated PID reuse.

The computer must stay awake and the Next.js server must stay running. Closing
a browser tab does not stop the scheduler. A computer restart requires starting
the backend and `npm run worker:local` again; no OS login/startup service is
installed. Local scheduling is intentionally not presented as an always-on
production deployment. Do not run local and hosted schedulers together unless
that extra invocation load is intended.

#### Background worker fault verification (2026-11-29)

`tests/background-queue.test.mjs` now drives the real migration SQL and worker
orchestrator together in isolated PGlite, with a simulated network boundary:

- RPC outage persists a retry with a future deadline; immediate polls cannot
  bypass the delay, and recovery completes the same queue/source row.
- A second overlapping worker cannot process the source while the first holds
  its queue lease.
- Losing queue completion after submission leaves a recoverable running lease;
  after expiry the next worker receives the persisted bytes/signature and
  completes without preparing or logically broadcasting another transaction.

Run with `node --test tests/background-queue.test.mjs
 tests/background-worker.test.mjs tests/mint.test.mjs tests/payouts.test.mjs`
(on one line). The mint/payout suites independently exercise their actual
transaction processors with mocked RPCs and confirm signed transaction reuse.
These are deterministic fault-injection tests, not a live RPC outage, real
process kill, multi-connection Postgres stress test, or production load test.

### Shared API request limits

Apply `supabase/migrations/20261129184738_api_rate_limits.sql` **before deploying**
the route changes. The service-only RPC `consume_api_rate_limit` atomically
maintains a 60-second window in `api_rate_limits`, shared across all Vercel
instances. RLS denies browser database roles. The server hashes each subject;
raw wallets, IPs, tokens and signatures are not stored in these counters.

| Policy | Requests / 60 seconds | Routes |
| --- | ---: | --- |
| Login verification | 15 / validated wallet | POST `/api/users` |
| Coupon creation | 10 / authenticated student | POST `/api/coupons` |
| Coupon redemption | 30 / authenticated sponsor | POST `/api/coupons/redeem` |
| Student transactions (shared budget) | 60 / authenticated student | POST `/api/claim`, `/api/attendance`, `/api/rsvp`, `/api/rsvp/confirm`, `/api/rsvp/refund`; GET `/api/rsvp` |

Existing nonce limits remain: 5/wallet/minute, 300 total/minute, and optionally
30/trusted proxy requester/minute. New protected account limits use the session's
server-verified user ID; forged body IDs and forwarded headers do not change it.
The transaction budget leaves room for normal claim/status polling. Background
worker calls have their own secret and leases and do not consume student limits.

Exhaustion returns HTTP 429, a safe `message`, `retryable: true`, `Retry-After`
(seconds), and `Cache-Control: no-store`. Rejected attempts do not move the reset
time. Limiter database/transport failures return 503 with `Retry-After: 5`; no
business operation proceeds unchecked. Inactive counters older than one day are
cleaned in bounded, nonblocking batches as requests arrive. Fixed windows can
allow a burst across a boundary; these are application abuse limits, not DDoS
protection or a substitute for edge/network traffic controls. Anonymous random
wallet floods still require those controls. No new provider or env key is needed.

### Editing and deleting badge catalog entries

Migration: `20261130135446_badge_catalog_management.sql` (apply before route
release). Existing events and reward requirements must all reference catalog
rows; the migration deliberately fails rather than silently changing orphaned
assignments. Foreign keys and indexes protect both past/current events and
inactive/expired reward requirements, including concurrent assignments.

- Admin-only `PATCH /api/badges/catalog` accepts `badge_key` plus at least one of
  `tr_title`, `en_title` (150 characters), `tr_desc`, `en_desc` (2000 characters).
  Only supplied fields change. Empty/whitespace or null clears a field. Unknown
  fields, including `image_url`, `metadata_uri`, and ownership fields, return 400.
  Existing Unicode legacy keys are accepted. Returns `{success:true,badge}`;
  a missing key returns 404. This edits catalog display text, not issued NFT
  metadata or uploaded JSON files.
- Admin-only `DELETE /api/badges/catalog?badge_key=...` returns
  `{success:true,badge_key}`. Missing records return 404. A reference from any
  event or reward requirement returns 409. The service-only transactional
  `delete_catalog_badge` RPC checks the admin role, locks the catalog row, and
  uses database foreign keys as the final assignment/delete race guard.
- Assets and on-chain NFTs are retained. Deleting a catalog row does not burn a
  badge or remove its public metadata. Removed static legacy keys are not
  resurrected by `badges.json` during event/reward validation; legacy POST keys
  remain reserved to prevent replacing their historical metadata.
- Browser database roles still have no catalog access. Service-role UPDATE is
  granted only for the four text columns; metadata/image/key edits are denied.

### Sample university/club catalog for the test platform

`20261130140321_seed_demo_universities_clubs.sql` seeds the four universities
already present in `lib/universities.ts`: COMU (3 clubs), AGU (2), ITU (2), and
METU/ODTU (2). It is applied to the shared test database. New club descriptions
are labeled as samples; records do not imply verified institutional onboarding.
Existing COMU/Muhendishane IDs, administrators and event links are preserved.
New sample clubs have no administrator assigned. Reapplying the seed does not
create duplicates or overwrite edited records. University slugs remain stable;
club IDs returned by the API are database UUIDs, not the old mock-data slugs.
The public list and detail APIs require no code or response-shape changes.

### Isolated concurrency and burst tests

Run `npm run test:concurrency` with Docker running. The runner starts a disposable
Postgres 17 container on a random loopback port, creates a uniquely named database,
applies the real migrations, and removes the database/container after the run.
It never loads `.env.local` or uses Supabase or Solana credentials. Existing Docker
containers and application databases are retained. Ordinary `npm run test:backend`
does not require Docker; the multi-connection suite is a separate command.

CI provides a temporary Postgres service through `CAMPUS_TEST_POSTGRES_URL`, pointing
to its loopback `/postgres` control database. The runner still creates and drops
only its own random test database. Hosted addresses, unrelated database names,
connection-string query overrides and invalid run IDs are rejected. Never point
this variable at a shared database service. Prefer the default disposable Docker
container for local runs.

The HTTP harness executes the real coupon and attendance handlers, database-backed
role validation, rate limiter, SQL functions, triggers and background-worker
orchestrator over up to 50 separate service-role connections. Auth session lookup
and Solana processors are test doubles. Fifty requests sharing one QR produce one
attendance, one mint job and one full refund. Last-credit coupon races are repeated
ten times against two different campaigns. Lock contention is observed through
`pg_stat_activity`, rather than inferred from `Promise.all` alone. Same-campaign
retries, the real coupon rate limit, overlapping workers and expired lease tokens
are also checked.

The 5/20/50-user levels each run one paid-attendance burst, drain the queue with two
workers, and run one coupon burst. Each student must finish with one minted badge,
one full refund, one coupon and no remaining spendable credit. Fake chain operations
are counted to reject duplicates. Results, HTTP status counts, p50/p95/max timings,
queue wait and worker durations are saved to `.local-worker/concurrency-report.json`.
The CI `concurrency` job uploads this file as an artifact after a successful run.

These are local handler/database measurements, not a sustained load test or a
Vercel/Solana capacity benchmark. They exclude Next.js routing, wallet signatures,
TLS, real RPC latency and deployment resource limits. No frontend code, real SOL,
NFT mint/burn or live data mutation is involved.

### Running the application in Docker

Docker runs the Next.js application and its API routes in production mode using
Node 22. Supabase and Solana remain external services; no application database is
created or migrated by Compose. Vercel deployments and the existing local
`npm run dev` workflow are retained.

With Docker running and your existing `.env.local` configured:

```sh
docker compose up --build -d
docker compose ps
docker compose logs -f app
```

Open `http://localhost:3000`. If another local server uses that port, run
`APP_PORT=3002 docker compose up --build -d` and open `http://localhost:3002`.
Stop the container with `docker compose down`. Rebuild after source changes;
this production container does not use hot reload or mount the source directory.

The multi-stage Dockerfile installs from `package-lock.json`, generates standalone
output after backend lint/type/tests pass, and copies only runtime dependencies, static assets and public files to the
final image. It runs as the unprivileged `node` user. The `DOCKER_BUILD=1` flag only
changes Docker's build output; ordinary builds retain their existing configuration.
The health check expects an unauthenticated 401 from `/api/auth/me` and makes no
database or blockchain calls.

The build-context allowlist excludes `.env.local`, other environment files, Git
history, host dependencies, caches, test reports and private key files. Compilation
uses non-secret placeholders. Compose supplies runtime configuration from the
local environment file; never commit that file or pass live credentials as build
arguments. Avoid printing resolved `docker compose config` output because it can
contain the runtime environment; use `docker compose config --quiet` to validate.

The internal background-jobs endpoint is disabled in the local container by
default. Existing live scheduling continues to target Vercel. A separately
deployed Docker instance needs its own reachable HTTPS address and scheduler;
enable its endpoint explicitly with `DOCKER_BACKGROUND_JOBS_ENABLED=true` and
configure the matching `CRON_SECRET`. Compose does not start a second local worker.
The separate `npm run test:concurrency` command still manages its own disposable
Postgres container and does not use this application's Compose service.

The `docker-image` CI job builds the image and probes its standalone server and
static assets using dummy runtime credentials. It verifies non-root execution
and the absence of a baked service key or root environment files; it does not
query the shared database or submit blockchain transactions.
