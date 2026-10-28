# Native worker integration lane

Run `node services/core/quality/workers-native.mjs` only inside the disposable loopback PostgreSQL QA cluster. Both `CORE_QA_ADMIN_DATABASE_URL` and `CORE_QA_RUNTIME_DATABASE_URL` must be explicitly provisioned, point to the same loopback endpoint and parent `shopping_home_qa_*` database. The existing API login URL establishes the permitted cluster boundary; its login is never used to execute worker code.

The lane creates a separate `shopping_home_qa_workers_<random UUID>` database and the unique temporary login `basket_worker_qa_ci`. The login is NOSUPERUSER, NOBYPASSRLS, NOCREATEDB, NOCREATEROLE and NOREPLICATION. It inherits only the private `basket_worker` union of dedicated source, alert and Wallet roles, with no shopper `basket_api` membership. Its generated password exists only in memory and is never reported. An existing login of that name blocks the run; credentials are not overwritten.

The child database consumes protected foundation bytes through core bootstrap and additive worker migrations through `bootstrapWorkers`. The admin seeds only synthetic accounts, a `.test` source, a variant, a watch and a Wallet item. Worker operations use distinct real native role-login connections and the worker guard. The parent core/recovery database is not queried or changed beyond cluster-level creation of this own child database and login. The lane closes every connection, drops its own child database and removes its own temporary login; cleanup errors fail the result. Group roles remain in the disposable cluster for other lanes.

Checks exercise:

1. Separate PostgreSQL backend connections, restricted flags and absence of shopper membership.
2. Eight simultaneous source receipt retries through actual ingestion produce one observation identity, alert episode and outbox record.
3. Eight simultaneous dispatchers submit that event exactly once to a controlled in-process provider sink.
4. An exception after actual episode/outbox creation rolls back the new observation, evaluation floor, episode and outbox together.
5. Real SQL timezone conversion matches local 09:00 before and after DST; simultaneous scheduling keeps unique revision windows.
6. Eight simultaneous Wallet reminder generators and dispatchers produce one additional real outbox delivery and no duplicate controlled submission.
7. Other-owner Wallet reads are denied, and the worker cannot read the Wallet vault table.

The lane prints a bounded JSON receipt with PASS/FAIL/BLOCKED, assertion descriptions and a failure stage/type. It never prints URLs, passwords, customer facts or raw database exceptions. Missing connections and unsafe/nonfresh configuration are BLOCKED, not a synthetic pass.

Current local evidence: JavaScript syntax check passed; execution without native QA connections returned BLOCKED, exit 2. Native execution is pending the CI lane. The separate `wallet.test.mjs` PGlite tests do not substitute for this native run. No result here qualifies external source permission, real email receipt, Apple devices, process crashes, backup restore, or independent production release review.
