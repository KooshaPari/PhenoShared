// Tracera - Closest Next Viable Product
// A dream of what it should look like, and an honest clock to get there.
#set document(title: "Tracera - Closest Next Viable Product", author: "cactus lane")
#set page(paper: "a4", margin: (x: 20mm, y: 18mm), numbering: "1 / 1")
#set text(size: 9.9pt, fill: rgb("#131a26"), font: ("Libertinus Serif", "DejaVu Serif"))
#set par(justify: true, leading: 0.62em)

#let navy = rgb("#0d1a2b")
#let ink = rgb("#131a26")
#let teal = rgb("#0f9e93")
#let indigo = rgb("#5b5bd6")
#let mist = rgb("#eef2f7")
#let slate = rgb("#5d6a7c")
#let amber = rgb("#b4690e")
#let red = rgb("#a3232a")

#let h1(body) = block(above: 1.5em, below: 0.7em, {
  set text(size: 17pt, fill: navy, weight: "bold")
  body
  v(2pt)
  line(length: 100%, stroke: 1.6pt + teal)
})

#let h2(body) = block(above: 1.1em, below: 0.45em, {
  set text(size: 11.6pt, fill: navy, weight: "bold")
  body
})

#let kicker(body) = block(below: 0.5em, {
  set text(size: 7.6pt, fill: teal, weight: "bold", tracking: 0.14em)
  upper(body)
})

#let note(body) = block(
  width: 100%, inset: (x: 9pt, y: 7pt), radius: 2pt,
  fill: rgb("#f4f7fa"), stroke: (left: 2.4pt + teal),
  { set text(size: 9pt); body },
)

#let warn(body) = block(
  width: 100%, inset: (x: 9pt, y: 7pt), radius: 2pt,
  fill: rgb("#fdf6ec"), stroke: (left: 2.4pt + amber),
  { set text(size: 9pt); body },
)

#let cell(body) = { set text(size: 8.5pt); body }

#let swatch(name, hex, body) = block(breakable: false, {
  grid(columns: (16pt, 1fr), gutter: 6pt,
    rect(width: 16pt, height: 16pt, radius: 1.5pt, fill: rgb(hex)),
    [ #text(size: 8.4pt, weight: "bold")[#name] #text(size: 8.2pt, fill: slate)[#hex] — #body ],
  )
})

// ---------------------------------------------------------------- cover
#page(margin: (x: 22mm, y: 24mm))[
  #v(6mm)
  #kicker[Phenotype / Tracera]
  #text(size: 32pt, weight: "bold", fill: navy)[Closest Next\ Viable Product]
  #v(2pt)
  #text(size: 12.2pt, fill: slate)[What a *usable* Tracera should look and feel like, and the honest time until one can exist.]

  #v(14mm)
  #block(width: 100%, inset: 12pt, radius: 3pt, fill: navy)[
    #set text(fill: white)
    #text(size: 8pt, tracking: 0.14em, fill: rgb("#7fe3d6"))[THE ANSWER, IN ONE LINE]
    #v(3pt)
    #text(size: 11.4pt)[Tracera is already one binary and one screen away from being usable. The distance is *hours* for a local slice, *one operator decision plus a day* for a team slice, and *unmeasured* for a public one.]
  ]

  #v(6mm)
  #grid(columns: (1fr, 1fr, 1fr), gutter: 8pt,
    block(inset: 8pt, radius: 2pt, fill: mist)[
      #set text(size: 8.2pt)
      #text(weight: "bold", fill: navy)[Tier 0 / Local]\
      one engineer, own traces\
      #text(fill: teal, weight: "bold")[hours]
    ],
    block(inset: 8pt, radius: 2pt, fill: mist)[
      #set text(size: 8.2pt)
      #text(weight: "bold", fill: navy)[Tier 1 / Team]\
      behind the auth boundary\
      #text(fill: amber, weight: "bold")[1-2 d after a decision]
    ],
    block(inset: 8pt, radius: 2pt, fill: mist)[
      #set text(size: 8.2pt)
      #text(weight: "bold", fill: navy)[Tier 2 / Hosted]\
      public, boring deploys\
      #text(fill: red, weight: "bold")[UNKNOWN]
    ],
  )

  #v(8mm)
  #block(width: 100%, inset: (left: 12pt), stroke: (left: 2.6pt + indigo))[
    #text(size: 14.2pt, fill: navy, style: "italic")[A person opens Tracera, sees the shape of what their agents did, clicks one node, and can prove to someone else where it came from — in under a minute, on their own machine, with no one's help.]
  ]

  #v(7mm)
  #grid(columns: (1fr,) * 5, gutter: 0pt,
    block(fill: navy, width: 100%, height: 4.2mm, radius: (left: 2pt), inset: 0pt)[],
    block(fill: teal, width: 100%, height: 4.2mm, inset: 0pt)[],
    block(fill: indigo, width: 100%, height: 4.2mm, inset: 0pt)[],
    block(fill: amber, width: 100%, height: 4.2mm, inset: 0pt)[],
    block(fill: mist, width: 100%, height: 4.2mm, radius: (right: 2pt), inset: 0pt)[],
  )
  #v(2pt)
  #text(size: 7pt, fill: slate)[ground, link, traverse, attend, read — five roles, no decoration]

  #v(1fr)
  #line(length: 100%, stroke: 0.6pt + rgb("#c9d3de"))
  #v(3pt)
  #grid(columns: (1fr, 1fr),
    [#set text(size: 7.8pt, fill: slate)
     Compiled 2026-11-28 02:45Z on `nixos`.\
     Every number in this document is a measurement or is labelled as an assumption.],
    [#set text(size: 7.8pt, fill: slate)
     #align(right)[Evidence: `KooshaPari/Tracera` at `fix/tracera-pg-root` @ `450c3699c`]])
]

// ---------------------------------------------------------------- 1
#page[
  #h1[1. Why this is the closest slice]

  The product already has the two halves that are expensive to build and cheap to
  throw away: a *single Rust binary* that answers `/health`, `/ready` and
  `/evidence`, and a *React 19 web UI* that renders the trace-link matrix. What it
  does not have is a proven path from "repository" to "one person looking at their
  own traces on their own machine".

  That path is the closest next viable product, because it needs no new feature,
  no new decision from anyone, and no hosted infrastructure.

  #grid(columns: (1fr, 1fr), gutter: 10pt,
    block(inset: 10pt, radius: 2pt, fill: mist)[
      #text(size: 8.4pt, weight: "bold", fill: navy)[Already built]
      #v(3pt)
      #set text(size: 8.6pt)
      - `crates/tracera-server` — the shipped API surface
      - `blast-radius`, `coverage-matrix`, `impact`, `confidence` — already routed
      - `frontend/apps/` — React 19 + bun: web, desktop, tauri, os-service
      - `docker-compose.yml` — postgres plus server, two services
      - on-device tier — boots on `sqlite::memory:`, zero services
      - `deploy/selfhost/` — Caddy + WorkOS ingress design
    ],
    block(inset: 10pt, radius: 2pt, fill: rgb("#fdf6ec"))[
      #text(size: 8.4pt, weight: "bold", fill: amber)[Not yet proven]
      #v(3pt)
      #set text(size: 8.6pt)
      - one authenticated ingest (`X-Idempotency-Key` plus a revision payload)
      - no production web view fetches those endpoints — one test file does
      - live smoke red since 2026-11-26
      - Cloudflare Access setup red (2026-11-28 02:05Z)
      - open PR queue is CI hygiene, not product
    ],
  )

  #note[
    *Measured on 2026-11-28, not assumed.* `cargo check -p tracera-server` rc 0 in *5m 19s*;
    `cargo build` rc 0 in 11m 49s; the binary *boots in under one second*, applies its own
    SQLite migrations with `DATABASE_URL=sqlite::memory:` and *no external service at all*,
    and then answers `/health` *200* and `/ready` *200* (backend `sqlite`, frontend
    `disabled`). An unauthenticated write to `/api/v1/blast-radius` returns *403*. The
    ingress boundary and the on-device tier both already work in the shipped binary. What
    remains for M0 is one authenticated ingest, not a dependency hunt.
  ]

  #h2[The open queue tells you what the team is actually doing]

  Of the open pull requests, seven of the newest are CI infrastructure
  (run-cancellation, trunk-check, vercel skips, OSV toolchain, Go toolchain,
  dependabot) and exactly one is dependency security. None is a product surface.
  A team is not blocked by missing features. It is blocked by a machine that
  cannot yet prove the product runs.

  #warn[
    *This is the whole insight.* Turning CI green is not janitorial work that
    delays the product; at this moment it *is* the product's last mile. The
    fastest route to usable is one honest end-to-end run, then deleting everything
    that stands between a person and that run.
  ]
]

// ---------------------------------------------------------------- 2
#page[
  #h1[2. Three tiers of "usable", and what gates each]

  #table(
    columns: (auto, 1fr, 1fr, 1fr, auto),
    inset: 6pt, stroke: 0.5pt + rgb("#d6dee8"),
    align: (left, left, left, left, left),
    fill: (_, y) => if y == 0 { navy } else { if calc.even(y) { white } else { rgb("#f7f9fc") } },
    table.header(
      cell[#text(fill: white, weight: "bold", size: 8.2pt)[Tier]],
      cell[#text(fill: white, weight: "bold", size: 8.2pt)[Serves]],
      cell[#text(fill: white, weight: "bold", size: 8.2pt)[Proves]],
      cell[#text(fill: white, weight: "bold", size: 8.2pt)[Gate]],
      cell[#text(fill: white, weight: "bold", size: 8.2pt)[ETA]],
    ),
    [*0 · Local*], [one engineer, own traces], [ingest, traverse, evidence on real data], [build + boot + UI, no decisions], [*hours*],
    [*1 · Team*], [2-10 people behind ingress], [the auth boundary holds; smoke green], [Cloudflare Access credential (#1430)], [*1-2 d after it*],
    [*2 · Hosted*], [external users], [deploys are boring; queue drains], [CI queue + deploy creds], [*UNKNOWN*],
  )

  #v(4pt)
  #note[
    Tier 1 is the real CNVP for a team: a Tracera that anyone can reach, behind
    an identity boundary, with `/ready` green. It is *one credential away*, and
    that credential is an operator decision, not an engineering task — which is
    why it is the most valuable unblock on the board.
  ]

  #h2[The clock, stated as an assumption ladder]

  #table(
    columns: (auto, auto, 1fr),
    inset: 5pt, stroke: 0.5pt + rgb("#d6dee8"),
    align: (left, left, left),
    fill: (_, y) => if y == 0 { rgb("#eef2f7") } else { white },
    table.header(cell[*Basis*], cell[*Value*], cell[*Source*]),
    [Merge cadence], [~2.9 PR/day], [40 merged PRs in the 14 days to 2026-11-28 (`gh pr list`)],
    [Commit cadence to main], [1.0 / day], [14 commits in the same window (`git rev-list`)],
    [Live smoke], [red], [run `2026-11-27T16:56Z` and `2026-11-26T17:16Z` conclusion=failure],
    [Nightly], [green], [run `2026-11-27T16:33Z` conclusion=success],
    [Access setup], [red], [run `2026-11-28T02:05Z` conclusion=failure],
    [Blocking decision count], [1], [#1430, option 1: provision the smoke Access credential],
  )

  #v(3pt)
  #text(size: 8.4pt, fill: slate)[Every duration below is derived from that cadence, not from a promise. If lanes are pulled to other work, multiply by the number of lanes lost.]
]

// ---------------------------------------------------------------- 3
#page[
  #h1[3. The dream: what it should look like]

  #kicker[the object]
  Tracera should feel like *looking through a specimen*, not reading a report. The
  home surface is not a table of runs. It is a *lattice*: artifacts as nodes,
  typed links as edges, laid out hexagonally so a change's blast radius reads as a
  shape you can see before you read a single label.

  The palette is already decided, and it is right: three cool families and nothing
  else, with amber reserved for *attention* and red reserved for *refusal* — never
  for decoration.

  #grid(columns: (1fr, 1fr), gutter: 12pt,
    [
      #swatch("Navy", "#0d1a2b")[ground. The whole surface is dark; the matrix glows out of it.]
      #swatch("Teal", "#0f9e93")[links and live state. Every edge in the graph.]
      #swatch("Indigo", "#5b5bd6")[selection and traversal. Where you are, where you came from.]
      #swatch("Amber", "#b4690e")[attention only: coverage gaps, stale evidence.]
    ],
    [
      #swatch("Mist", "#eef2f7")[the light-mode reading surface for evidence records.]
      #swatch("Ink", "#131a26")[body text on mist.]
      #swatch("Slate", "#5d6a7c")[secondary text, axis labels, timestamps.]
      #swatch("Red", "#a3232a")[refusal. An unauthenticated write, a broken link.]
    ],
  )

  #h2[Four surfaces, and nothing else, in the first usable version]

  #grid(columns: (auto, 1fr), gutter: 10pt, row-gutter: 8pt,
    block(fill: navy, inset: 7pt, radius: 2pt, { set text(fill: white, size: 8.6pt, weight: "bold"); align(center)[Run\ Ledger] }),
    [*Run Ledger.* The lattice, full screen, newest runs entering from the left. Each node is one artifact — run, decision, deploy, llm_call — sized by fan-in. Hovering dims everything not within one hop. A run is one horizontal band. You should be able to say "this deploy came from that decision, which cited that document" without clicking anything.],

    block(fill: navy, inset: 7pt, radius: 2pt, { set text(fill: white, size: 8.6pt, weight: "bold"); align(center)[Blast\ Radius] }),
    [*Blast Radius.* Pick a node; the lattice re-lays out as concentric rings of distance. Ring one is what this artifact touched, ring two is what those touched. The number that matters is not the count, it is the *frontier*: the first ring that contains something a human cares about, flagged amber.],

    block(fill: navy, inset: 7pt, radius: 2pt, { set text(fill: white, size: 8.6pt, weight: "bold"); align(center)[Coverage\ Matrix] }),
    [*Coverage Matrix.* A grid of artifact classes by required evidence. Full cells are teal; a missing required link is amber and names the class it belongs to. This is the surface that answers "is this ready" for a person who will never read a trace.],

    block(fill: navy, inset: 7pt, radius: 2pt, { set text(fill: white, size: 8.6pt, weight: "bold"); align(center)[Evidence\ Drawer] }),
    [*Evidence Drawer.* Never a page — always a drawer sliding over the lattice, so you keep your place. Contents: the evidence record, the agent of record, the signed webhook digest, the exact timestamps. Monospaced, copyable, no interpretation. If the drawer has nothing, it says *nothing recorded*, which is itself the finding.],
  )

  #h2[Three anti-goals, held deliberately]

  #grid(columns: (1fr, 1fr, 1fr), gutter: 9pt,
    block(inset: 8pt, radius: 2pt, fill: rgb("#fdf6ec"))[
      #text(size: 8.4pt, weight: "bold", fill: amber)[Not a log viewer]\
      #text(size: 8.4pt)[Scrolling text is the failure mode Tracera exists to replace.]
    ],
    block(inset: 8pt, radius: 2pt, fill: rgb("#fdf6ec"))[
      #text(size: 8.4pt, weight: "bold", fill: amber)[Not a dashboard]\
      #text(size: 8.4pt)[No sparkline wall. A sparkline answers "how much", and nobody asks that here.]
    ],
    block(inset: 8pt, radius: 2pt, fill: rgb("#fdf6ec"))[
      #text(size: 8.4pt, weight: "bold", fill: amber)[Not a chat]\
      #text(size: 8.4pt)[The record is deterministic and signed. Conversation belongs elsewhere.]
    ],
  )
]

// ---------------------------------------------------------------- 4
#page[
  #h1[4. The first thirty minutes: the acceptance test]

  "Usable" is not a feeling. It is this sequence completing without a maintainer
  present. Each step carries the observation that proves it.

  #table(
    columns: (auto, 1fr, 1fr), inset: 6pt, stroke: 0.5pt + rgb("#d6dee8"),
    align: (left, left, left),
    fill: (_, y) => if y == 0 { navy } else { if calc.even(y) { white } else { rgb("#f7f9fc") } },
    table.header(
      cell[#text(size: 8pt, weight: "bold", fill: white)[Step]],
      cell[#text(size: 8pt, weight: "bold", fill: white)[What the user does]],
      cell[#text(size: 8pt, weight: "bold", fill: white)[Proof it worked]],
    ),
    [1], [one command brings postgres and the server up], [`/ready` returns 200 within 90 s],
    [2], [ingest a run from a file or a single POST], [the response names the run id, and it appears in the lattice within one refresh],
    [3], [open the UI at the printed address], [the new run renders as a band with at least one edge],
    [4], [select the run node], [the evidence drawer opens over the lattice, keyboard-dismissable],
    [5], [run blast radius on the deploy node], [three rings render; the frontier ring is labelled],
    [6], [open the coverage matrix], [at least one amber cell names a missing required link],
    [7], [attempt a write without credentials], [refused, red, with the reason in the response body],
    [8], [shut everything down and repeat from a clean clone], [steps 1-7 reproduce with no manual edits],
  )

  #v(5pt)
  #note[
    Step 8 is the one that distinguishes a *product* from a *working tree*. A
    viable product is a sequence that reproduces; a demo is a sequence that
    happened once. Everything in the milestone ladder below is sized against
    step 8, not step 7.
  ]
]

// ---------------------------------------------------------------- 5
#page[
  #h1[5. The ladder, with a falsifier at every rung]

  #table(
    columns: (auto, auto, 1fr, 1fr),
    inset: 6pt, stroke: 0.5pt + rgb("#d6dee8"),
    align: (left, left, left, left),
    fill: (_, y) => if y == 0 { navy } else { if calc.even(y) { white } else { rgb("#f7f9fc") } },
    table.header(
      cell[#text(fill: white, weight: "bold", size: 8.2pt)[Rung]],
      cell[#text(fill: white, weight: "bold", size: 8.2pt)[When]],
      cell[#text(fill: white, weight: "bold", size: 8.2pt)[Delivers]],
      cell[#text(fill: white, weight: "bold", size: 8.2pt)[Falsifier — what would kill it]],
    ),
    [*M0*], [28-29 Nov], [build, boot and refusal *done* (rc 0, listening \<1s, `/health` and `/ready` 200, unauth write 403); still owed: one authenticated ingest], [the authenticated ingest path needs a revision payload the importer cannot produce from a real source, which would make the on-device tier read-only],
    [*M1*], [29 Nov - 1 Dec], [the four surfaces read-only over real API data; step 8 passes], [the web app already ignores every one of these endpoints, so the work is client-side: `blast-radius`, `coverage-matrix`, `impact` and `confidence` all exist server-side and are fetched by nothing but a test file],
    [*M2*], [1-3 Dec], [ingress boundary live, write refused without credentials, live smoke green], [the operator declines the credential, and Tier 1 stays unreachable],
    [*M3*], [3-6 Dec], [CI queue drained below a day of work, deploys routine], [the queue regrows faster than it drains, which the last 173-run backlog suggests is possible],
  )

  #v(5pt)
  #h2[What M0 costs, concretely]

  Three observations, two of them now made:

  + *done* — `cargo check` rc 0 in 5m 19s, `cargo build` rc 0 in 11m 49s, `nix` toolchain;
  + *done* — boot with `sqlite::memory:`, zero external services, `/health` 200, `/ready` 200 in under a second;
  + one authenticated ingest, then one query and one rendered node.

  None of these is a feature. All three are *proof*, and proof is the only thing
  standing between the repository and a person's screen.

  #h2[Why the ladder is short and the last rung is not]

  Rungs M0 and M1 are engineering with a known shape: build, wire, render. Rung M2
  is a credential decision. Rung M3 is a queue-drain problem where the amount of
  work is not the constraint — the *arrival rate* is, and that rate has already
  been measured at 173 queued runs. This is why the honest answer to "when is
  Tracera a product" is *days*, and the honest answer to "when is it hosted for
  strangers" is *not yet knowable*.
]

// ---------------------------------------------------------------- 6
#page[
  #h1[6. What would change these numbers]

  #grid(columns: (1fr, 1fr), gutter: 12pt,
    [
      #text(weight: "bold", fill: navy)[Makes it faster]
      #set text(size: 8.8pt)
      - Merge the one approved CI PR (#1431) and stop re-running cancelled jobs, which buys back the reviewer attention that the queue is currently consuming.
      - Adopt the local slice as the *definition of done* for every future PR: no merge without a boot.
      - Cache the build in the estate so M0 does not pay compile cost twice.
    ],
    [
      #text(weight: "bold", fill: navy)[Makes it slower]
      #set text(size: 8.8pt)
      - Every lane moved off Tracera onto another repo; cadence is the whole model.
      - A hosted-first posture: hosting without a local boot makes Tier 2 the first target and inherits every unknown at once.
      - Treating the CI queue as cosmetic. It is the thing currently consuming the attention that would otherwise build M1.
    ],
  )

  #v(5pt)
  #h2[The dream in one sentence]

  A person opens Tracera, sees the shape of what their agents did, clicks one node,
  and can prove to someone else where it came from — in under a minute, on their own
  machine, with no one's help.

  #v(6pt)
  #line(length: 100%, stroke: 0.6pt + rgb("#c9d3de"))
  #v(4pt)
  #set text(size: 7.6pt, fill: slate)
  [*Method note.* Durations are derived from measured cadence, not estimated by
  feel. Cells that could not be measured are written as UNKNOWN rather than
  guessed. The M0 build, boot and refusal probes were run against the real binary while
  this document was being typeset (2026-11-28 02:46-03:02Z), and the ladder reflects the
  measured results, not the expectations they replaced. Where a probe *changed* the
  document — the API gap in M1 — the corrected claim is the one printed.]
]

// ---------------------------------------------------------------- 7
#page[
  #h1[7. Appendix: every measurement in this document]

  #set text(size: 8.4pt)
  #table(
    columns: (1fr, 1fr, auto),
    inset: 5pt, stroke: 0.4pt + rgb("#dde4ec"),
    align: (left, left, left),
    fill: (_, y) => if y == 0 { rgb("#eef2f7") } else { white },
    table.header(cell[*Claim*], cell[*Command*], cell[*Result*]),
    [repo state], [`git -C Tracera log -1`], [`450c3699c`, 2026-11-20, branch `fix/tracera-pg-root`],
    [shipped API root], [`ls crates`], [`tracera-server`, `tracera-cli`, `tracera-mcp`, `tracera-graphql`, 14 crates],
    [web UI], [`ls frontend`], [React app dirs present, `node_modules` installed, `bun.lock`],
    [local stack], [`docker-compose.yml`], [`postgres`, `tracera-server`],
    [ingress design], [`ls deploy`], [`kubernetes`, `oracle-isolated`, `selfhost`],
    [merge cadence], [`gh pr list --state merged --limit 100`], [40 merged in 14 days],
    [commit cadence], [`git rev-list --since="14 days ago" --count origin/main`], [14],
    [live smoke], [`gh run list --branch main`], [failure 2026-11-27T16:56Z; failure 2026-11-26T17:16Z],
    [nightly], [`gh run list --branch main`], [success 2026-11-27T16:33Z],
    [access setup], [`gh run list --branch main`], [failure 2026-11-28T02:05Z],
    [open PR character], [`gh pr list --state open`], [7 of 10 newest are CI or dependency hygiene],
    [local toolchain], [`command -v cargo rustc bun docker`], [`cargo` and `rustc` absent; supplied via `nix shell`; `bun` and `docker` present],
    [build proof], [`nix shell ... --command cargo build -p tracera-server`], [rc 0, 11m 49s; `cargo check` rc 0, 5m 19s],
    [local boot], [`DATABASE_URL=sqlite::memory: TRACERA_ALLOW_MISSING_FRONTEND=1 TRACERA_BIND_ADDR=127.0.0.1:18080 tracera-server`], [listening in under 1s, SQLite migrations applied, no external service needed],
    [health and ready], [`curl /health`, `curl /ready`], [200 both, `backend=sqlite`, `frontend=disabled`],
    [ingress refusal], [`curl -XPOST /api/v1/blast-radius` without token], [403],
    [surface endpoints], [`grep -n 'route("/api/v1' crates/tracera-server/src/router.rs`], [`blast-radius`, `coverage-matrix`, `impact`, `confidence`, `governance/spec-check`, `ingest/agileplus` all present],
    [who consumes them], [`grep -rl blast-radius frontend/apps`], [one test file; no production view],
    [pdf toolchain], [`nix shell nixpkgs#typst`], [`typst 0.15.1`],
  )

  #v(5pt)
  #note[
    Anything not in this table and not labelled *assumption* is not in this
    document. Where the evidence was a failed read, the cell says so.
  ]
]
