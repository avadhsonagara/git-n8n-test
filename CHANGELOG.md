# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.0] — 2024-07-16

### Added

#### Resources
- **IOC** — Get IP, Get Domain, Get URL, Get File with automatic Base64 encoding for URLs and hash validation
- **Relationships** — Dynamic relationship dropdown (40+ types) for IP, Domain, URL, and File IOCs; cursor-based pagination with Return All mode
- **File Behaviour** — MITRE ATT&CK Tree and sandbox Behaviour Reports
- **Scan** — Scan File, Scan URL, Private Scan File, Private Scan URL with configurable polling, timeout, and binary data support; large file (>32 MB) via upload URL
- **Analysis** — Get Analysis and Get Private Analysis by ID
- **IOC Stream** — Cursor-paginated IOC stream with VT Intelligence filter support (Enterprise)
- **Threat Lists** — Latest and hourly snapshots for 12 threat categories (Enterprise)
- **ASM** — Search Issues with filter/pagination, Update Issue Status (Enterprise)
- **DTM** — List Alerts with filter/pagination, Update Alert with state and note (Enterprise)
- **Findings** — List Findings, Search Findings (POST), Get Finding by name (Enterprise)
- **Alerts** — List, Get, Get Document, Mark Read, Benign, Duplicate, Escalated, False Positive, Not Actionable, Resolved, Triaged, Track Externally (Enterprise)
- **Widget** — Generate embeddable VirusTotal widget URL with theme/size options and ready `<iframe>` HTML
- **Vulnerabilities** — Get Vulnerability by CVE ID, Get Relationships (comments, threat_actors, malware_families, reports, votes)

#### Infrastructure
- Centralized `transport/request.ts` with retry logic (3 attempts, exponential backoff), automatic rate-limit handling, and HTTP error mapping
- `apiRequestAllItems()` for cursor-based pagination
- `uploadFile()` for multipart file uploads with large-file support
- `GenericFunctions.ts` with IOC validation, URL encoding, response flattening, polling, binary reading, widget URL builder
- Full TypeScript strict mode
- ESLint with n8n-nodes-base community rules
- Prettier formatting
- Jest unit tests for all utility functions
- Credential type with connection test
- Dynamic `loadOptions` for relationship dropdowns
- `continueOnFail()` support

### Security
- API key stored securely via n8n credential system — never logged or exposed

[1.0.0]: https://github.com/your-org/n8n-nodes-google-threat-intelligence/releases/tag/v1.0.0
