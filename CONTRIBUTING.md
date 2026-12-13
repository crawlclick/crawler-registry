# Contributing

`crawlers.json` is generated from the registry compiled into the CrawlClick API, so it is not edited
by hand here. A pull request that edits it directly will be closed and turned into an issue.

## Report a correction or a missing agent

Open an issue with:

1. The agent's `id` (or, for a new agent, its name and vendor).
2. What is wrong or missing: a user-agent token, a range file, a reverse-DNS suffix, a
   `Signature-Agent` value, a key directory, or the phase.
3. **A link to the vendor's own documentation** that states it. Third-party bot lists, blog posts
   and observed traffic are not enough on their own; the registry only records what a vendor
   publishes about its own agent.

A maintainer checks the vendor's document, changes the API registry, re-runs
`npm run sync`, and updates `last_reviewed`.

## Change the code

Scripts, tests and the schema are ordinary pull requests. Run `npm test` (Node 22+) before you
open one.

## Security

Report anything that could let a client be misidentified as a verified agent privately, as
described in the organisation's [security policy](https://github.com/crawlclick/.github/blob/main/SECURITY.md),
not in a public issue.
