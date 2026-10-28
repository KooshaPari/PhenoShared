# Wallet reminder worker candidate

The worker persists calendar windows in the protected foundation's `wallet_reminder` table and queues real alert episodes/outbox rows through an injected transactional adapter. It never sends email itself, accesses Wallet codes, invents balances, or records automatic savings.

Migration `009_wallet_worker.sql` creates a separate non-login, non-superuser, non-bypass role `basket_wallet_worker`. Existing owner RLS applies. The shopper role receives no worker grants. A private worker connection must establish the authenticated job owner before operating; public API callers cannot pick `ownerId` through these functions.

Functions use `db.transaction(fn)` and `tx.query(sql,args)`:

- `scheduleWallet(db,{ownerId,walletId,now,channel='email'})` persists the current revision's windows and returns `{jobs}`.
- `runWalletReminders(db,{ownerId,walletId,now,channel='email',enqueue})` queues at most one due window per item and returns `{queued,reminderId}`. Pass `enqueueEpisode` from `alerts.mjs`; the same database transaction writes reminder state, episode, and outbox.
- `readWalletSchedule(tx,{walletId})` returns actual, non-superseded SQL rows.
- `revalidateWalletReminder(tx,outbox,now)` checks live owner-visible item, revision, status, mute, deletion, expiry and due time immediately before dispatch.
- `synchronizeWalletSchedule(tx,wallet)` invalidates queued/pending obsolete revisions and pending outbox records. Metadata-only versions keep the schedule revision and existing deduplication windows.

09:00 local calendar dates are converted by PostgreSQL `AT TIME ZONE`, not fixed UTC-second subtraction. Date-only value remains valid through its local expiry day. Unknown expiry generates no schedule. One late catch-up replaces missed windows, and omitted windows are persisted as superseded so a later scheduling pass cannot resurrect them. Window uniqueness is `(wallet_item_id,schedule_revision,window_days,channel)`.

`node --test services/worker/wallet.test.mjs` executes seven isolated PGlite SQL tests: FA-WALLET-01 rename/version replay, -02 old schedule cancellation and dispatch revalidation, -03 exact DST instants, -04 one catch-up with persisted deduplication, -05 used/archived/expired/muted suppression, -07 unknown expiry, and ownership plus transaction rollback. The test-only enqueue adapter writes actual episode/outbox rows without invoking a live provider. Test scaffolding grants only its isolated role episode insertion; the operated worker uses the private combined worker role. These are real persisted SQL assertions, not native PostgreSQL, provider delivery, Apple-device or production qualification.

FA-WALLET-06 belongs to core mutation/revision handling: preserve `value_origin`, record an adjustment reason, and do not manufacture savings. This worker does not mutate amounts. Core endpoints and the shared acceptance driver must independently demonstrate that case.

Rollback: remove the candidate worker entry points, then revert the additive catch-up column and worker grants in an isolated migration rehearsal. Do not drop existing historical reminders or rewrite protected schemas. Native DB, driver-level acceptance, external provider and independent release review remain separate gates.
