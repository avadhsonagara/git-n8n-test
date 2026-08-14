# Public Scanning operations

Use the Public Scanning operations to submit files and URLs to Google Threat Intelligence for scanning, and to retrieve the resulting analysis. Results are public (visible to other GTI users), same as scanning through the VirusTotal website.

Credentials: see [Credentials](../../README.md#credentials) in the main README.

## Operations

- **Scan File** — Upload and scan a file. Files over 32 MB are automatically routed through a presigned upload URL instead of a direct upload; this happens transparently, no extra configuration needed.
- **Scan URL** — Submit a URL for scanning.
- **Get a URL/File Analysis** — Retrieve an analysis report by ID, with an optional "Wait for Completion" toggle to poll until the scan finishes instead of returning the in-progress state immediately.

## Related resources

- [Scan a file API reference](https://gtidocs.virustotal.com/reference/files-scan)
- [Get a URL/file analysis API reference](https://gtidocs.virustotal.com/reference/analysis)
- Back to the [main README](../../README.md)

## Common issues

### Password-protected ZIP errors come from the API, not the node

Scan File accepts an optional ZIP password. An incorrect password, a non-ZIP file with a password supplied, a corrupted ZIP, or a ZIP containing multiple files will all be rejected by the API itself (HTTP 401) — the node passes the password through as-is and doesn't pre-validate the archive.

### Large files just take longer, they don't need different handling

There's no size-based option to configure — files under 32 MB upload directly, larger ones (up to 650 MB) go through the presigned-URL flow automatically.

### Results are public

Anything scanned here becomes visible to other GTI/VirusTotal users, same as scanning through the public website. Use Private Scanning if that's not acceptable for the file or URL in question.
