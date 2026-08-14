# RS Alert operations

Use the RS Alert operations to list, retrieve, and update Security Command Center-style alerts and findings from a Google Cloud project connected to Google Threat Intelligence. These operations require an Enterprise-tier API key, and use a different API surface (OAuth-based, Google Cloud project-scoped) from every other resource in this node.

Credentials: see [Credentials](../../README.md#credentials) in the main README. RS Alert additionally requires a Google Cloud **Project ID** on the credential — this is separate from ASM's own Project ID field elsewhere in the node.

## Operations

- **Get All RS Alerts** — List all RS alerts for the project, with AIP-160 filter syntax and sorting.
- **Get RS Alert** — Retrieve a specific RS alert by ID or full resource name.
- **Get RS Alert Document** — Retrieve a document attached to an RS alert.
- **List RS Alert Findings** — List all RS security findings for the project.
- **Get RS Alert Finding** — Retrieve a specific RS security finding by ID.
- **Update RS Alert Status** — Execute a state-transition action (Benign, Duplicate, Escalated, Triaged, Resolved, False Positive, Not Actionable, Read, Externally Tracked).

## Related resources

- [List Alerts API reference](https://gtidocs.virustotal.com/reference/list-alerts)
- [List Findings API reference](https://gtidocs.virustotal.com/reference/list-findings)
- Back to the [main README](../../README.md)

## Common issues

### Findings don't have a status field

Alerts have a `state` you can filter and transition through (`NEW`, `TRIAGED`, `RESOLVED`, etc.). Findings don't — they're stateless, point-in-time events. Filtering List RS Alert Findings on a state-like value won't work; filter on fields like `provider`, `severity_analysis.severity_level`, `detail.detail_type`, or `alert` instead.

### Filter fields are snake_case, response fields are camelCase

This is expected, not a bug: filter and `orderBy` expressions use snake_case field names (`severity_analysis.severity_level`), while the JSON response uses camelCase (`severityAnalysis.severityLevel`) — standard protobuf-to-JSON mapping. The node's Simplify output already reads the camelCase response shape correctly.

### The page-size ceiling is 1000, and it's also the default Limit

Every internal pagination request is capped at 1000 items per call — this is the API's own per-request maximum, and it's also what the Limit field defaults to.

### "Mark as Duplicate" doesn't specify which alert it's a duplicate of

The API supports an optional `duplicateOf` field on this action to name the alert being duplicated. This node doesn't currently expose it — "Mark as Duplicate" transitions the alert's state without recording which other alert it duplicates.

### List RS Alert Findings has no sort option

Unlike Get All RS Alerts, this operation doesn't expose an `orderBy`/Sort field, even though the underlying API supports one.
