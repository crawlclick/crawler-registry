# CrawlClick crawler registry

[![CI](https://github.com/crawlclick/crawler-registry/actions/workflows/ci.yml/badge.svg)](https://github.com/crawlclick/crawler-registry/actions/workflows/ci.yml)
[![License](https://img.shields.io/github/license/crawlclick/crawler-registry)](LICENSE)

The list of AI crawlers and agents that [CrawlClick](https://www.crawlclick.com) identifies, as open
data: each agent's user-agent tokens, what its fetches are for, whether CrawlClick ever places a
disclosed insertion for it, and the vendor-published sources that can verify it (IP range files,
reverse-DNS suffixes, Web Bot Auth key directories).

It is the same list CrawlClick's production proxy matches requests against, so a bot rule you build
from it agrees with how CrawlClick classifies the same traffic.

- **Data:** [`crawlers.json`](crawlers.json) (also served at <https://docs.crawlclick.com/crawlers.json>)
- **Schema:** [`schema/crawlers.schema.json`](schema/crawlers.schema.json) (JSON Schema 2020-12)
- **TypeScript:** [`types/crawlers.d.ts`](types/crawlers.d.ts) exports `Crawlers` (the file) and `Agent` (one entry).
- **Field reference:** <https://docs.crawlclick.com/verification/registry/>
- **One page per agent:** <https://docs.crawlclick.com/crawlers/>

## Use it

```bash
curl -s https://raw.githubusercontent.com/crawlclick/crawler-registry/main/crawlers.json \
  | jq -r '.agents[] | select(.phase == "user_live") | "\(.product)\t\(.ua_match | join(","))"'
```

The SDKs load and match it for you: [`@crawlclick/sdk`](https://github.com/crawlclick/crawlclick-js)
(TypeScript), [`crawlclick`](https://github.com/crawlclick/crawlclick-python) (Python), and the
[`crawlclick` CLI](https://github.com/crawlclick/crawlclick-cli) (`crawlclick registry list`).

Cache the file and refresh it daily or weekly. The range files and key directories it points at
change more often than the registry does; fetch those on their own schedule.

## What is in it

```json
{
  "last_reviewed": "2026-11-23",
  "agents": [
    {
      "id": "chatgpt-user",
      "vendor": "OpenAi",
      "product": "ChatGPT-User",
      "phase": "user_live",
      "ad_eligible": true,
      "ua_match": ["chatgpt-user"],
      "rdns_suffixes": [],
      "ip_range_source": "https://openai.com/chatgpt-user.json",
      "supports_signature": true,
      "signature_agent": null,
      "key_directory": null,
      "docs": "https://developers.openai.com/api/docs/bots"
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `last_reviewed` | Date the registry was last checked against the vendors' documentation. A staleness signal, not a publication date. |
| `id` | Stable lower-case identifier, e.g. `gptbot`. |
| `vendor` | The company that runs the agent, as the API's internal vendor name (`OpenAi`, `CommonCrawl`, …). Compare case-insensitively. |
| `product` | The agent's name as its vendor writes it. |
| `phase` | What the fetch is for: `training`, `search_index`, `user_live`, `agentic` or `unknown`. |
| `ad_eligible` | Whether CrawlClick's policy allows a disclosed placement for this agent in principle. Necessary, not sufficient (see below). |
| `ua_match` | Lower-case substrings that identify the agent in a `User-Agent` header; any one matching is enough. Empty for an agent that sends an ordinary browser user agent. |
| `rdns_suffixes` | Hostname suffixes (each starting with a dot) for forward-confirmed reverse DNS. |
| `ip_range_source` | The vendor's published IP range file, or `null`. Usually JSON; for Amazon an HTML page with the JSON embedded. |
| `supports_signature` | Whether the vendor says the agent signs requests with Web Bot Auth. |
| `signature_agent` | The URL the agent sends in its `Signature-Agent` header, or `null`. When set, a signed request can be identified by this header alone. |
| `key_directory` | The vendor's Ed25519 key directory (`/.well-known/http-message-signatures-directory`), or `null`. |
| `docs` | The vendor's own documentation. Every fact in the entry should be checkable there. |

## How to match a user agent

Lower-case the whole `User-Agent` header, walk `agents` **in file order**, and stop at the first
entry with a `ua_match` token that appears anywhere in the string. Entries are ordered from most
specific to most generic, so do not sort them before matching.

If nothing matches and the request carries both `Signature` and `Signature-Input`, compare its
`Signature-Agent` URL (case-insensitive, trailing slashes removed) with each entry's
`signature_agent`.

**A user-agent match is a claim, not an identity.** Any client can send any user agent. Verify
before granting anything that matters, with the vendor's
[published IP ranges](https://docs.crawlclick.com/verification/ip-ranges/),
[forward-confirmed reverse DNS](https://docs.crawlclick.com/verification/reverse-dns/) or a
[Web Bot Auth signature](https://docs.crawlclick.com/verification/web-bot-auth/).

## What `ad_eligible` means

`true` means CrawlClick's policy allows a disclosed placement for the agent in principle. A request
from it is billed only when, in addition, its phase is `search_index`, `user_live` or `agentic`, it
reached a verified tier, and no authoritative check contradicted it. Training crawls are never
ad-eligible.

`false` marks agents CrawlClick identifies and measures but never monetises: training crawlers, and
crawlers that also rank the publisher in ordinary search, such as Googlebot and Bingbot, where
showing a crawler something different from what readers see would be cloaking. Prices and payouts
are on the [pricing page](https://www.crawlclick.com/pricing/), never in this file.

## Where it comes from

The registry is compiled into the CrawlClick API and exported by its `crawlclick registry` command.
This repository and <https://docs.crawlclick.com/crawlers.json> are both generated from that export
(`scripts/sync-from-api.mjs`, which needs the private API checkout), so they always agree. Each
entry is written from its vendor's own documentation, linked in `docs`.

**If a vendor's documentation disagrees with an entry, the vendor is right.** Open an issue with a
link to the vendor's document; see [CONTRIBUTING.md](CONTRIBUTING.md).

## Checks

```bash
npm test    # Node 22+, no dependencies
```

After a structural schema change, run `npm run generate:types` and commit the regenerated declaration.
`npm test` compares it with the current schema without writing files. The types describe the JSON
shape, not runtime constraints such as patterns or minimum lengths.

The tests enforce the schema and the rules the API keeps: unique ids, known phases, training never
ad-eligible, an https vendor citation on every entry, lower-case tokens, dot-prefixed rDNS suffixes,
key directories at the well-known path, unique `Signature-Agent` values, and no entry shadowed by an
earlier one's tokens. Each vendor must have one consistent spelling. Every signing agent must have
a key directory on its own entry or another entry from the same vendor.

## Licence

- Data (`crawlers.json`): [CC BY 4.0](DATA-LICENSE).
- Code (scripts, tests, schema): [Apache-2.0](LICENSE).
