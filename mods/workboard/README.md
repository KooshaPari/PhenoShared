# workboard

A read-only board, in a mod. One JSON file in, five lanes of cards on screen,
each card's three cells, and the evidence behind whichever card you pick.

Nothing here runs a program, reads a second file, writes anything, or reaches
the network. The shell it runs in is the only one that decides what a mod may
do; this one asks for none of it.

## What the three cells mean

A card is not "done" because anything said so. It carries three independent
facts, and only their combination picks a lane:

| cell | question | who can set it |
|---|---|---|
| `machine` | what did a check command actually return? | a `herdr-app check`-style run |
| `agent` | what did an agent claim, and was that claim confirmed by a machine? | the agent, plus a machine re-check |
| `human` | did a person say they did it? | a person |

The lanes, in order, and the rule that reaches each one:

```
blocked       machine is FAIL or BLOCKED
machine_check machine is not PASS                 (no verdict reads as UNKNOWN; STALE is also
                                                   not a PASS, so it lands here)
agent_check   machine PASS, agent claim not confirmed by a machine
human_attest  machine PASS, agent confirmed, no human attestation
done          machine PASS, agent confirmed, human attested
```

Two of those rules are the point of the mod, and both were written because the
alternative is a lie that looks like progress:

- **A failed machine check blocks, even when a human has attested.** Attestation
  is the last gate, never a bypass.
- **A human attestation never moves a card past an agent check it has not
  verified.** An unverified claim is a claim. The card stays in `agent_check`
  until a machine confirms it, however many people clicked.

The board itself is a report, so it also has a `problems` list: a schema that is
not `workboard/1`, a duplicate id, a card that says `lane: done` while its cells
say otherwise, a credential in a title. Anything on that list is displayed above
the lanes. A stranger's board is shown as untrusted, not repaired.

## The fixture

`fixtures/board.json` has six cards, one per interesting combination, so a
reviewer can see every lane without running anything. It also has four source
cells (the things the board is *about*), one of them deliberately stale to prove
that a PASS nobody re-checked decays to `STALE` rather than sitting there
looking green.

Point the mod at a different board with `props.file`, a `shared("workboard.file")`
value, or by installing a copy at `<appHome>/mods/workboard/fixtures/board.json`.
`props.board` takes an object directly. If none of those resolve, the mod says
so in one sentence naming the path it looked for; it does not invent a board.

## Reading it

Every string that reaches a label, a card, or the evidence panel is passed
through `redact` first: `sk-`, `ghp_`, `github_pat_`, `AKIA`, `xox[bpar]-`,
private-key headers and `Bearer` tokens become `<redacted>`. `summarize` redacts
the whole board once, on the way in, so no renderer downstream can leak a value
it was handed.

## The two gates

```
herdr-app check mods/workboard          # the shell: parses and renders once
npx tsc --noEmit -p mods/workboard      # the types, source files only
node mods/workboard/test/board.test.mjs # 19 checks: acceptance + negative controls
```

`tsconfig.json` is committed because the shell writes `jsconfig.json` and git
ignores it; the committed file makes the type gate identical on every clone. Run
`herdr-app check` once first, since it generates the `gpui-kit.d.ts` ambient the
types need.

## Layout

| file | what it is |
|---|---|
| `board.js` | the whole decision surface: lanes, redaction, staleness, problems. No imports, no I/O, so it is testable in plain node |
| `main.js` | the view: header, source strip, lanes, card panel, footer. Gives elements to facts, decides nothing |
| `test/board.test.mjs` | A0-A10 acceptance and N1-N8 negative controls |
| `fixtures/board.json` | one card per lane, plus a stale source |

The split is deliberate: everything a reviewer would argue about is in
`board.js`, and everything that needs a running shell is in `main.js`.
