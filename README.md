# n8n-nodes-google-threat-intelligence

[![npm version](https://img.shields.io/npm/v/n8n-nodes-google-threat-intelligence.svg)](https://www.npmjs.com/package/n8n-nodes-google-threat-intelligence)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![n8n Community Node](https://img.shields.io/badge/n8n-Community%20Node-orange)](https://docs.n8n.io/integrations/community-nodes/)

This is an n8n community node. It lets you use **Google Threat Intelligence** in your n8n workflows.

Google Threat Intelligence (GTI) is Google's threat intelligence platform, combining a global crowdsourced detection network, Mandiant's frontline incident response intelligence, and Google Cloud's global security telemetry into a single source for IOC enrichment, public/private malware sandboxing, vulnerability intelligence, real-time IOC feeds and threat lists, Attack Surface Management (ASM), Digital Threat Monitoring (DTM), and RS Alert/finding lifecycle management.

[n8n](https://n8n.io/) is a [fair-code licensed](https://docs.n8n.io/reference/license/) workflow automation platform.

[Installation](#installation)
[Operations](#operations)
[Credentials](#credentials)
[Compatibility](#compatibility)
[Usage](#usage)
[Resources](#resources)

## Installation

Follow the [installation guide](https://docs.n8n.io/integrations/community-nodes/installation/) in the n8n community nodes documentation, using the package name `n8n-nodes-google-threat-intelligence`.

<details>
<summary>Other installation options (local development, Docker)</summary>

**Local development:**

```bash
git clone <this-repository-url>
cd n8n-nodes-google-threat-intelligence
npm install
npm run build      # or `npm run build:win` on Windows
```

Point a local n8n instance at the built package via the `N8N_CUSTOM_EXTENSIONS` environment variable:

```bash
export N8N_CUSTOM_EXTENSIONS="/path/to/n8n-nodes-google-threat-intelligence/dist"
n8n start
```

**Docker:**

```dockerfile
FROM n8nio/n8n:latest
USER root
RUN npm install -g n8n-nodes-google-threat-intelligence
USER node
```

</details>

## Operations

8 resources, 30 operations:

| Resource | Operation | Description |
|---|---|---|
| **IOC Enrichment** | Get IP Report | Retrieve threat report for IPv4/IPv6 addresses |
| | Get Domain Report | Retrieve threat report for domain names |
| | Get URL Report | Retrieve threat report for URLs (auto URL-safe base64 encoding) |
| | Get File Report | Retrieve threat report for files by hash (MD5, SHA1, SHA256) |
| **Vulnerability** | Get Vulnerability | Retrieve details for a specific CVE (auto-prefixes plain CVE IDs with `vulnerability--`) |
| | List Vulnerabilities | List and filter vulnerabilities with sorting |
| **ASM** *(Enterprise)* | Get All ASM Alerts | Search and retrieve all Attack Surface Management alerts/issues |
| | Get ASM Alert | Retrieve a single ASM alert/issue detail by ID |
| | Update ASM Alert Status | Update the status of an ASM alert/issue (12 status enums) |
| | Get ASM Projects | List the ASM projects available to the credential |
| **DTM** *(Enterprise)* | Get All DTM Alerts | List Digital Threat Monitoring alerts for the organization |
| | Get DTM Alert | Retrieve a single DTM alert by ID |
| | Update DTM Alert Status | Update the status or notes of a DTM alert |
| **Public Scanning** | Scan File | Upload and scan a public file |
| | Scan URL | Submit a public URL for scanning |
| | Get a URL/File Analysis | Retrieve a public URL or file analysis report by ID |
| **Private Scanning** *(Enterprise)* | Scan Private File | Upload and scan a file without making results public |
| | Scan Private URL | Submit a URL for scanning without making results public |
| | Get a Private URL/File Analysis | Retrieve a private URL or file analysis report by ID |
| | Get a Private File Report | Retrieve a report for a privately scanned file by SHA-256 |
| | Get a Private URL Report | Retrieve a report for a privately scanned URL |
| **Feed Ingestion** *(Enterprise)* | Get IOC Stream (Notifications) | Retrieve a stream of IOCs from the GTI IOC Stream feed |
| | Get the Latest Threat List | Retrieve the latest snapshot of a threat list (14 categories) |
| | Get an Hourly Threat List | Retrieve a specific hourly snapshot of a threat list |
| **RS Alert** *(Enterprise)* | Get All RS Alerts | List all RS alerts for a Google Cloud project |
| | Get RS Alert | Retrieve a specific RS alert by ID or name |
| | Get RS Alert Document | Retrieve a document attached to an RS alert |
| | List RS Alert Findings | List all RS security findings for a Google Cloud project |
| | Get RS Alert Finding | Retrieve a specific RS security finding by ID |
| | Update RS Alert Status | Execute a state-transition action (Benign, Duplicate, Escalated, Triaged, etc.) |

Operations marked *Enterprise* require premium API access. RS Alert operations additionally require a GCP Project ID on the credential; ASM's alert/issue operations have their own separate, optional ASM Project ID field on the node itself. See [docs/google-threat-intelligence.md](docs/google-threat-intelligence.md) for the full operation reference.

## Credentials

You need a Google Threat Intelligence account to use this node.

- **API Key** (`apiKey`, required) — sent as the `x-apikey` header for standard endpoints, or exchanged for a cached OAuth 2.0 bearer token for RS Alert's Enterprise endpoints. Get it from [Google Threat Intelligence API Key Settings](https://www.virustotal.com/gui/my-apikey).
- **Project ID** (`projectId`, optional) — your organization's Google Cloud Project ID, required only for **RS Alert** operations. Find it in the URL when accessing GTI Alerts (`project=projects/your-project-ID`), or from your onboarding materials. (ASM's alert/issue operations have their own separate, optional Project ID field on the node itself — not this credential field.)

ASM, DTM, Private Scanning, Feed Ingestion, and RS Alert operations require an Enterprise-tier API key; a standard/public key only works with IOC Enrichment, Public Scanning, and Vulnerability operations. See [docs/credentials.md](docs/credentials.md) for the full setup walkthrough.

To set up the credential: add a **Google Threat Intelligence** node, create a new credential, fill in the API Key (and Project ID if needed), save, then test with an operation such as **Get IP Report** for `8.8.8.8`.

## Compatibility

- Minimum n8n version: `1.0.0`
- Minimum Node.js version: `18.17.0`
- Minimum npm version: `9.0.0`

No known version incompatibilities.

## Usage

- **Dual authentication** — a single `x-apikey` header for standard GTI endpoints, with automatic OAuth 2.0 token exchange (cached in memory) for RS Alert's Enterprise endpoints.
- **Pagination** — ASM, DTM, RS Alert, and vulnerability listing expose a **Return All** toggle to auto-paginate, or manual page-size/cursor fields for single-page control.
- **Public & Private Scanning** — password-protected ZIP uploads, sandbox interaction rules, storage regions, and large file uploads (files up to 650 MB; anything over 32 MB is automatically routed through a presigned upload URL instead of a direct multipart upload).
- **Automated polling** — **Get Analysis** / **Get a Private URL/File Analysis** support built-in polling (`Wait for Completion`) with configurable retry interval and timeout until the scan reaches a terminal status.
- **Resilient requests** — stepped retry/backoff (5s/10s/15s) on HTTP 429 and 5xx responses.

## Resources

- [n8n community nodes documentation](https://docs.n8n.io/integrations/#community-nodes)
- [Google Threat Intelligence API documentation](https://gtidocs.virustotal.com/reference/api-overview)
- [Google Threat Intelligence API key settings](https://www.virustotal.com/gui/my-apikey)

---

## Project Structure

The node follows an n8n-style per-resource/per-operation layout (inspired by community nodes such as `n8n-nodes-dfir-iris`), without a versioning layer:

```
nodes/GoogleThreatIntelligence/
├── GoogleThreatIntelligence.node.ts   # Node class — composes all resource properties
├── actions/
│   ├── node.type.ts                   # Discriminated resource/operation type map
│   ├── router.ts                      # Dispatches resource+operation to the right module
│   ├── ioc/
│   │   ├── iocEnrichment/             # getIpReport, getDomainReport, getUrlReport, getFileReport
│   │   └── feedIngestion/             # getIocStream, getLatestThreatList, getHourlyThreatList
│   ├── vulnerability/                 # getVulnerability, listVulnerabilities
│   ├── alerts/
│   │   ├── asm/                       # getAllAsmAlerts, getAsmAlert, updateAsmAlertStatus
│   │   ├── dtm/                       # getAllDtmAlerts, getDtmAlert, updateDtmAlertStatus
│   │   └── rsAlert/                   # getAllRsAlerts, getRsAlert, getRsAlertDocument, ...
│   └── fileScanning/
│       ├── publicScanning/            # scanFile, scanUrl, getAnalysis
│       └── privateScanning/           # scanPrivateFile, scanPrivateUrl, getPrivateAnalysis, ...
├── helpers/                           # utils.ts — shared validation, parsing, polling helpers
├── interfaces/                        # Shared enums and TypeScript interfaces
└── transport/                         # apiRequest, uploadFile, OAuth token exchange/cache

credentials/
└── GoogleThreatIntelligenceApi.credentials.ts

tests/
└── GenericFunctions.test.ts
```

Each resource folder exports a `{Resource}.resource.ts` that assembles the operation selector and re-exports its operation modules; each `{operation}.operation.ts` exports its own `description` (UI fields) and `execute()` (request logic).

---

## Testing & Linting

```bash
npm test        # Jest — 43 unit tests (helpers, transport retry policy, validation)
npm run lint    # ESLint against n8n-nodes-base rules
npm run build   # TypeScript compile to dist/
```

---

## License

[MIT](LICENSE)
