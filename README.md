# n8n-nodes-google-threat-intelligence

[![npm version](https://img.shields.io/npm/v/n8n-nodes-google-threat-intelligence.svg)](https://www.npmjs.com/package/n8n-nodes-google-threat-intelligence)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![n8n Community Node](https://img.shields.io/badge/n8n-Community%20Node-orange)](https://docs.n8n.io/integrations/community-nodes/)

An **n8n Community Node** for **Google Threat Intelligence** (VirusTotal Enterprise & GCP Threat Intelligence API). Automate IOC lookups, public and private file/URL scanning, real-time IOC feeds, threat lists, Attack Surface Management (ASM), Digital Threat Monitoring (DTM), Vulnerability Intelligence, and RS Alerts directly inside your n8n workflows.

---

## Prerequisites

### System & Environment Requirements
- **Node.js**: `v18.17.0` or higher.
- **npm**: `v9.0.0` or higher.
- **n8n**: `v1.0.0` or higher (Self-hosted, Desktop, or Docker).

### API Credentials Required
- **Google Threat Intelligence / VirusTotal API Key**: Required for all operations. Get your API key from [VirusTotal API Key Settings](https://www.virustotal.com/gui/my-apikey).
- **GCP Project ID** *(Required for RS Alert & ASM only)*: Your organization's Google Cloud Project ID assigned for GTI Enterprise APIs.

---

## Overview

Google Threat Intelligence (GTI) combines VirusTotal's crowdsourced threat network with Mandiant's frontline intelligence and Google Cloud security infrastructure.

This node provides native n8n integration for both the VirusTotal API v3 (`www.virustotal.com/api/v3`) and the GTI Enterprise API (`threatintelligence.googleapis.com`, used for RS Alerts).

### Key Highlights

- **Dual Authentication** — A single `x-apikey` header for standard VirusTotal endpoints, with automatic OAuth 2.0 token exchange (cached in memory) for RS Alert's Enterprise endpoints.
- **Header Standard Compliance** — Explicit `User-Agent` and `x-tool` headers across scanning endpoints to retain access to `gti_assessment` and premium attributes.
- **Public & Private Scanning** — Password-protected ZIP uploads, sandbox interaction rules, storage regions, and large file uploads (>32 MB via presigned upload URLs).
- **Automated Polling** — Built-in analysis polling with configurable retry intervals and timeouts.
- **Enterprise Alert Lifecycle** — Full status-transition coverage for ASM, DTM, and RS Alerts.
- **Resilient Requests** — Stepped retry/backoff (5s/10s/15s) on HTTP 429 and 5xx responses.
- **n8n Standards Compliant** — Verified against `eslint-plugin-n8n-nodes-base`'s `nodes` and `credentials` rule sets.

---

## Resources & Operations

8 resources, 29 operations:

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

Operations marked *Enterprise* require premium API access and, for ASM/RS Alert, a GCP Project ID.

---

## Installation

### Option A: Local Development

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

Open `http://localhost:5678`, create a workflow, search for **Google Threat Intelligence**, and add the node.

### Option B: Install via n8n GUI (Community Nodes)

1. Open your n8n Web UI.
2. Go to **Settings** → **Community Nodes** → **Install a Community Node**.
3. Enter package name: `n8n-nodes-google-threat-intelligence`.
4. Agree to the terms and click **Install**.

### Option C: Docker

```dockerfile
FROM n8nio/n8n:latest
USER root
RUN npm install -g n8n-nodes-google-threat-intelligence
USER node
```

---

## Credentials Setup

1. Add a **Google Threat Intelligence** node to your workflow.
2. Under **Credential to connect with**, select **Create New Credential**.
3. Fill in:
   - **API Key** (`apiKey`, required): Your VirusTotal / GTI API key.
   - **Project ID** (`projectId`, optional): Your Google Cloud Project ID — required for ASM and RS Alert operations.
4. Click **Save**, then test with an operation such as **Get IP Report** for `8.8.8.8`.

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
npm test        # Jest — 35 unit tests (helpers, transport retry policy, validation)
npm run lint    # ESLint against n8n-nodes-base rules
npm run build   # TypeScript compile to dist/
```

---

## License

[MIT](LICENSE)
