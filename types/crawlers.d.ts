// Generated from schema/crawlers.schema.json by npm run generate:types. Do not edit.

export interface Crawlers {
  "last_reviewed": string;
  "agents": Array<Agent>;
}

export interface Agent {
  "id": string;
  "vendor": string;
  "product": string;
  "phase": "training" | "search_index" | "user_live" | "agentic" | "unknown";
  "ad_eligible": boolean;
  "ua_match": Array<string>;
  "rdns_suffixes": Array<string>;
  "ip_range_source": string | null;
  "supports_signature": boolean;
  "signature_agent": string | null;
  "key_directory": string | null;
  "docs": string;
}
