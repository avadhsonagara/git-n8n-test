# Feed Ingestion operations

Use the Feed Ingestion operations to pull real-time IOC notifications and pre-built threat lists from Google Threat Intelligence. These operations require an Enterprise-tier API key.

Credentials: see [Credentials](../../README.md#credentials) in the main README.

## Operations

- **Get IOC Stream (Notifications)** — Retrieve a stream of IOC notifications, filterable by date, origin, entity type, source, and notification tag.
- **Get the Latest Threat List** — Retrieve the latest snapshot of one of 14 threat list categories (ransomware, phishing, malware, etc.).
- **Get an Hourly Threat List** — Retrieve a specific hourly snapshot of a threat list.

## Related resources

- [Get objects from the IoC Stream API reference](https://gtidocs.virustotal.com/reference/get-objects-from-the-ioc-stream)
- [Get latest threat list API reference](https://gtidocs.virustotal.com/reference/get-latest-threat-list)
- Back to the [main README](../../README.md)

## Common issues

### Page-size limits are lower than you might expect

Get IOC Stream is capped at 40 items per request (the API's own maximum), and threat list operations cap at 4000. Return All still fetches everything by paginating automatically — these limits only affect how many requests happen behind the scenes.

### Hourly Threat List timestamps are UTC and lag behind real time

Hourly snapshots are only retrievable up to 30 days back, and the most recent hour is typically not yet available (the feed lags roughly 2 hours behind current UTC time). Requesting the current hour or a very old hour will return an empty or error response from the API, not the node.

### Filter/query syntax is space-separated

Both the IOC Stream `filter` field and the Threat List `query` field join multiple conditions with spaces (e.g. `entity_type:file origin:hunting`), not commas or `AND`. The Threat List query field also accepts the literal word `and` as a separator per the API docs — both forms work.
