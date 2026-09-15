# Data Sources and Interim Plan

## 1) Interim dataset (until Reddit scraper is ready)
- Source: Hugging Face zkpbeats/reddit_ds_479243
- License: MIT; size ~3.03M rows; format: Parquet
- Key fields: text, label, dataType, communityName, datetime, username_encoded, url_encoded
- Access: https://huggingface.co/datasets/zkpbeats/reddit_ds_479243

Usage in P2 (temp):
- Treat `url_encoded` as a grouping key for pseudo-threads when available; otherwise group temporally within `communityName` for short windows
- Use `text` for detection/emotion modeling; respect MIT license; no attempt to de-anonymize
- Document assumptions and any heuristics used to build thread contexts

## 2) Moderation resources (for policy and evaluation design)
- Preventing flame-wars in your language's user-base (r/ProgrammingLanguages)
  - Key takeaways: culture > bikeshedding; strong defaults + linters; clear community rules; avoid paternalism; enforce with data where possible
  - Link: https://old.reddit.com/r/ProgrammingLanguages/comments/r4uldv/preventing_flamewars_in_your_languages_userbase/
- A Guide to Extinguishing Flame Wars (r/modguide)
  - Key takeaways: define mechanics (Kindling/Sparks); intervene early; remove/lock trees; escalating consequences; do not take sides; bots/tooling (Toolbox, usernotes)
  - Link: https://old.reddit.com/r/modguide/comments/sa3r06/a_guide_to_extinguishing_flame_wars/

How this informs our system:
- Detection heuristics: look for Kindling (gatekeeping, provocations), Sparks (angry replies), Fanning the Flames (dismissive retorts). Escalation features track reply velocity and sentiment drift.
- Mediation strategies: emphasize neutrality and de-escalation; encourage reporting over engaging; offer alternative phrasings; allow “lock/stop” recommendations for severe cases.
- Evaluation rubrics: empathy, effectiveness, neutrality, constructive dialogue (aligned with modguide guidance).

## 3) Future data (crawler by @jrpii)
- PRAW/asyncpraw crawler with checkpoints and anonymization
- Store in PostgreSQL + Parquet (schema to match Thread/Comment/Labels)
- Respect subreddit policies and rate limits; add opt-out controls if required

