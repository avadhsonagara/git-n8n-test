---
title: Google Threat Intelligence node documentation
description: Learn how to use the Google Threat Intelligence node in n8n. Follow technical documentation to integrate Google Threat Intelligence into your workflows.
contentType: integration
nodeTitle: Google Threat Intelligence node documentation
packageName: n8n-nodes-google-threat-intelligence
nodeType: CUSTOM.googleThreatIntelligence
---

# Google Threat Intelligence node

Use the Google Threat Intelligence node to automate threat intelligence lookups and enterprise security operations against **Google Threat Intelligence** (VirusTotal Enterprise & the GCP Threat Intelligence API). This community node supports IOC enrichment, public and private file/URL scanning, threat feed ingestion, vulnerability intelligence, Attack Surface Management (ASM), Digital Threat Monitoring (DTM), and RS Alert lifecycle management.

On this page, you'll find a list of operations the Google Threat Intelligence node supports and links to more resources.

> **Credentials**
>
> Refer to [Google Threat Intelligence credentials](./credentials.md) for guidance on setting up authentication.

> **Community node**
>
> This is a community node. It's not built into n8n — install it from **Settings → Community Nodes** using the package name `n8n-nodes-google-threat-intelligence`, or run it locally via `N8N_CUSTOM_EXTENSIONS`. Refer to the [project README](../README.md) for installation options.

## Operations

- **IOC Enrichment**
  - Get IP Report — Retrieve a threat intelligence report for an IPv4/IPv6 address
  - Get Domain Report — Retrieve a threat intelligence report for a domain name
  - Get URL Report — Retrieve a threat intelligence report for a URL
  - Get File Report — Retrieve a threat intelligence report for a file by hash (MD5, SHA1, or SHA256)

- **Vulnerability**
  - Get Vulnerability — Retrieve details for a specific CVE
  - List Vulnerabilities — List and filter vulnerability collections

- **ASM** *(Enterprise)*
  - Get All ASM Alerts — Search and retrieve Attack Surface Management alerts/issues
  - Get ASM Alert — Retrieve a single ASM alert/issue by ID
  - Update ASM Alert Status — Update the status of an ASM alert/issue
  - Get ASM Projects — List the ASM projects available to the credential

- **DTM** *(Enterprise)*
  - Get All DTM Alerts — List Digital Threat Monitoring alerts for the organization
  - Get DTM Alert — Retrieve a single DTM alert by ID
  - Update DTM Alert Status — Update the status or notes of a DTM alert

- **Public Scanning**
  - Scan File — Upload and scan a public file
  - Scan URL — Submit a public URL for scanning
  - Get a URL/File Analysis — Retrieve a public URL or file analysis report by ID

- **Private Scanning** *(Enterprise)*
  - Scan Private File — Upload and scan a file without making results public
  - Scan Private URL — Submit a URL for scanning without making results public
  - Get a Private URL/File Analysis — Retrieve a private URL or file analysis report by ID
  - Get a Private File Report — Retrieve a report for a privately scanned file by SHA-256
  - Get a Private URL Report — Retrieve a report for a privately scanned URL

- **Feed Ingestion** *(Enterprise)*
  - Get IOC Stream (Notifications) — Retrieve a stream of IOCs from the GTI IOC Stream feed
  - Get the Latest Threat List — Retrieve the latest snapshot of a threat list
  - Get an Hourly Threat List — Retrieve a specific hourly snapshot of a threat list

- **RS Alert** *(Enterprise)*
  - Get All RS Alerts — List RS alerts for a Google Cloud project
  - Get RS Alert — Retrieve a specific RS alert by ID or resource name
  - Get RS Alert Document — Retrieve a document attached to an RS alert
  - List RS Alert Findings — List RS security findings for a Google Cloud project
  - Get RS Alert Finding — Retrieve a specific RS security finding by ID
  - Update RS Alert Status — Execute a state-transition action on an RS alert (Benign, Duplicate, Escalated, Triaged, etc.)

Operations marked *Enterprise* require premium Google Threat Intelligence API access. RS Alert operations additionally require a **Project ID** on the credential. ASM's alert/issue operations have their own separate, optional **ASM Project ID** field (sent as the `PROJECT-ID` header) — this is not the credential's Project ID field.

## Node reference

### IOC Enrichment: URL and hash handling

- URLs submitted to **Get URL Report** are automatically normalized and encoded using VirusTotal's URL-safe base64 scheme (no padding) before the lookup.
- File hashes submitted to **Get File Report** are validated as MD5 (32 hex chars), SHA1 (40 hex chars), or SHA256 (64 hex chars).

### Public and Private Scanning: file size and polling

- Files up to 650 MB are supported; files larger than 32 MB are automatically routed through a presigned upload URL instead of a direct multipart upload.
- **Get Analysis** / **Get a Private URL/File Analysis** poll the analysis endpoint on an interval until the scan completes or a timeout is reached.
- Private Scanning exposes additional options not available on Public Scanning: ZIP password extraction, sandbox interaction rules (`disableSandbox`, `enableInternet`, `interceptTls`), retention period, storage region, and locale.

### Feed Ingestion: threat list categories and formats

**Get the Latest Threat List** and **Get an Hourly Threat List** support 14 threat list categories (Malware, Ransomware, Phishing, Cryptominers, Infostealers, and others) and 5 export formats (`json`, `csv`, `stix`, `stix-sentinel`, `misp`).

### DTM and RS Alert: filtering, pagination, and status transitions

- **Get All DTM Alerts** filters on dedicated, separately-named query parameters rather than a generic filter string: `status`, `severity`, and `alert_type` (each repeatable/multi-select), `since`/`until` (date range), `mscore_gte` (minimum maliciousness score), `sort`/`order`, and a free-text Lucene `search` string. Alert listing follows HTTP `Link`-header-style cursor pagination.
- RS Alert supports `orderBy` and `filter` query parameters, and **Update RS Alert Status** executes named state-transition actions rather than an arbitrary status value.

## Related resources

- [Google Threat Intelligence API documentation](https://gtidocs.virustotal.com/reference/api-overview)
- [VirusTotal API key settings](https://www.virustotal.com/gui/my-apikey)
- Refer to the [project README](../README.md) for the full resource/operation reference table and local development setup.
