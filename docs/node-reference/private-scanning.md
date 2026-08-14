# Private Scanning operations

Use the Private Scanning operations to submit files and URLs for scanning without making the results public. These operations require an Enterprise-tier API key.

Credentials: see [Credentials](../../README.md#credentials) in the main README.

## Operations

- **Scan Private File** — Upload and scan a file privately, with sandbox interaction options, ZIP password support, retention period, and storage region.
- **Scan Private URL** — Submit a URL for private scanning, with sandbox selection and the same retention/storage options as file scanning.
- **Get a Private URL/File Analysis** — Retrieve a private analysis's status by ID.
- **Get a Private File Report** — Retrieve a report for a privately scanned file by SHA-256 hash.
- **Get a Private URL Report** — Retrieve a report for a privately scanned URL.

## Related resources

- [Upload a file (private scanning) API reference](https://gtidocs.virustotal.com/reference/upload-file-private-scanning)
- [Get a private analysis API reference](https://gtidocs.virustotal.com/reference/private-analysis)
- Back to the [main README](../../README.md)

## Common issues

### Get a Private File Report only accepts SHA-256

Unlike the public Get File Report, this endpoint rejects MD5 and SHA-1 hashes outright. Use the SHA-256 returned by Scan Private File's analysis, not an MD5/SHA-1 you may already have on hand.

### CAPE Windows only for private URL sandbox interaction

Scan Private URL's sandbox interaction option supports `cape_win` only. Scan Private File's equivalent option supports both `cape_win` and `cape_linux` — the two aren't interchangeable.

### `gti_assessment` may need the `x-tool` header

Get a Private URL Report and Get a Private File Report expose an `x-tool` Additional Field. If `gti_assessment` comes back empty, set this field — some GTI enrichment data on private reports is gated behind it.

### The private analysis object is a thin polling object, not the final report

Get a Private URL/File Analysis only returns `date`, `status`, `pending_stages`, `sandbox_configuration`, and `sandbox_status` — it does not carry `stats`, `gti_assessment`, `url`, or any of the fields you'd get from the resulting file/URL report. Once status is `completed`, fetch the report separately with Get a Private File Report or Get a Private URL Report (or use Scan Private File/URL's own Simplify option, which does this polling and follow-up lookup for you).
