# Google Threat Intelligence node — per-resource reference

User-facing operation reference for each resource exposed by the **Google Threat Intelligence** n8n node, modeled on n8n's own [`app-nodes.md`](https://github.com/n8n-io/n8n-docs/blob/main/document-templates/app-nodes.md) template (the format `docs.n8n.io` uses for built-in node pages). This node is a community package, not a built-in node, so these pages live here rather than on `docs.n8n.io` — see the main [README](../../README.md) for the installation/credentials/operations overview that already covers all 8 resources in one table.

| Resource | Page |
|---|---|
| ASM (Attack Surface Management) | [asm.md](asm.md) |
| DTM (Digital Threat Monitoring) | [dtm.md](dtm.md) |
| Vulnerability | [vulnerability.md](vulnerability.md) |
| IOC Enrichment | [ioc-enrichment.md](ioc-enrichment.md) |
| Public Scanning | [public-scanning.md](public-scanning.md) |
| Private Scanning | [private-scanning.md](private-scanning.md) |
| Feed Ingestion | [feed-ingestion.md](feed-ingestion.md) |
| RS Alert | [rs-alert.md](rs-alert.md) |

Each page covers: what the resource's operations do, links to the underlying GTI API reference, and a "Common issues" section pulled from real quirks found during API verification (see `docs/api-context/*.md` for the full technical write-up behind each one).
