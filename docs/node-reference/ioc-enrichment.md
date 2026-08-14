# IOC Enrichment operations

Use the IOC Enrichment operations to retrieve threat reports for IP addresses, domains, URLs, and files directly from Google Threat Intelligence.

Credentials: see [Credentials](../../README.md#credentials) in the main README.

## Operations

- **Get IP Report** — Retrieve a threat report for an IPv4 or IPv6 address.
- **Get Domain Report** — Retrieve a threat report for a domain name.
- **Get URL Report** — Retrieve a threat report for a URL. The URL is automatically encoded to VirusTotal's base64 URL-safe object ID format — enter a normal URL, not the encoded ID.
- **Get File Report** — Retrieve a threat report for a file by hash (MD5, SHA1, or SHA256).

## Related resources

- [GTI IOC object reference (IP/Domain/URL/File)](https://gtidocs.virustotal.com/reference/api-overview)
- Back to the [main README](../../README.md)

## Common issues

### Severity field location differs by IOC type

On URL reports, `threat_severity` is a top-level field. On IP and Domain reports, there is no top-level `threat_severity` — the equivalent information is nested under `gti_assessment.severity`. If you're mapping fields downstream, check which object type you're working with.

### `attributes=` field filtering isn't documented for these endpoints

When Simplify is on, this node asks the API to pre-filter the response to just the simplified fields via an `attributes=` query parameter. None of the four IOC Enrichment endpoint docs confirm this parameter is actually honored server-side — it's a convention used elsewhere in the GTI API, applied here on the assumption it's harmless if ignored. Either way, the response is always trimmed down client-side to the same simplified fields, so Simplify's output is consistent regardless.
