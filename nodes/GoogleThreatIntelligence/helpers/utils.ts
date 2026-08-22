import { IDataObject, IExecuteFunctions, NodeOperationError } from 'n8n-workflow';
import { apiRequest, sleep } from '../transport';
import { IAnalysisResult, IScanOptions, Resource } from '../interfaces';

// ─────────────────────────────────────────────────────────────────────────────
// Project ID helper
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Resolves the Google Cloud Project ID for GTI RS Alerts and Findings operations.
 * Checks node parameter first, then falls back to credential `projectId`.
 * Throws NodeOperationError if neither is set.
 */
export async function getProjectId(
  context: IExecuteFunctions,
  itemIndex: number,
): Promise<string> {
  let projectId = '';
  try {
    projectId = context.getNodeParameter('projectId', itemIndex, '') as string;
  } catch {
    // Parameter might not exist on the operation
  }

  if (!projectId) {
    const credentials = await context.getCredentials('googleThreatIntelligenceApi');
    projectId = (credentials.projectId as string) || '';
  }

  if (!projectId) {
    throw new NodeOperationError(
      context.getNode(),
      'Google Cloud Project ID is required for Google Threat Intelligence RS Alerts and Findings operations.',
      {
        itemIndex,
        description:
          'Please enter your Google Cloud Project ID in the node parameter or in the Google Threat Intelligence API credential.',
      },
    );
  }

  return projectId.trim();
}

export async function getAsmExtraHeaders(
  context: IExecuteFunctions,
  itemIndex: number,
): Promise<Record<string, string>> {
  let projectId = '';
  try {
    const raw = context.getNodeParameter('asmProjectId', itemIndex, '') as
      | string
      | { value?: string; mode?: string }
      | undefined;
    if (typeof raw === 'string') {
      projectId = raw.trim();
    } else if (raw && typeof raw === 'object' && typeof raw.value === 'string') {
      projectId = raw.value.trim();
    }
  } catch {
    // Parameter might not exist on the operation
  }

  return projectId ? { 'PROJECT-ID': projectId } : {};
}

/**
 * Accepts either a bare RS Alert/Finding ID or a full resource name
 * (projects/{project}/alerts/{alert}) and returns just the last segment.
 */
export function parseResourceSegment(rawId: string): string {
  const parts = rawId.trim().split('/');
  return parts[parts.length - 1] || rawId.trim();
}

// ─────────────────────────────────────────────────────────────────────────────
// IOC / ID normalization helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Extracts the identifier portion from a GTI resource locator value.
 * Supports plain IDs, URLs (base64 encoding for VT URL lookups), and hashes.
 */
export function resolveIocId(value: string, type: 'url' | 'ip' | 'domain' | 'file'): string {
  const trimmed = value.trim();

  if (type === 'url') {
    // VT API expects URL-safe base64 without padding
    return encodeUrlForVt(trimmed);
  }

  if (type === 'file') {
    return validateHash(trimmed);
  }

  return trimmed;
}

/**
 * Encodes a URL to VirusTotal URL identifier format:
 * URL-safe base64 without trailing '=' padding.
 */
export function encodeUrlForVt(url: string): string {
  const raw = url.startsWith('http') ? url : `http://${url}`;
  const base64 = Buffer.from(raw).toString('base64');
  // URL-safe base64: replace + with - and / with _, strip trailing =
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * GTI/VT error messages for URL lookups sometimes embed the base64 URL-safe encoded ID rather
 * than the original URL (e.g. `URL "aHR0cHM6Ly8..." not found`) - not human-readable. Mutates
 * the error's message/description in place, replacing the encoded ID with the original URL, and
 * returns the same error for convenient re-throwing.
 */
export function humanizeUrlIdInError(error: unknown, encodedId: string, originalUrl: string): unknown {
  if (error && typeof error === 'object') {
    const err = error as { message?: unknown; description?: unknown };
    if (typeof err.message === 'string' && err.message.includes(encodedId)) {
      err.message = err.message.split(encodedId).join(originalUrl);
    }
    if (typeof err.description === 'string' && err.description.includes(encodedId)) {
      err.description = err.description.split(encodedId).join(originalUrl);
    }
  }
  return error;
}

/**
 * Validates that a string is a valid MD5, SHA1, or SHA256 hash.
 * Throws Error if invalid.
 */
export function validateHash(hash: string): string {
  const clean = hash.trim().toLowerCase();
  if (!/^[a-f0-9]{32}$/.test(clean) && !/^[a-f0-9]{40}$/.test(clean) && !/^[a-f0-9]{64}$/.test(clean)) {
    throw new Error(
      `Invalid hash: "${hash}". Must be a valid MD5 (32 chars), SHA1 (40 chars), or SHA256 (64 chars) hex string.`,
    );
  }
  return clean;
}

/**
 * Validates an IPv4 or IPv6 address string.
 */
export function validateIp(ip: string): string {
  const clean = ip.trim();
  // Basic validation — VT will reject invalid IPs with a 400
  if (!/^[\d.]+$/.test(clean) && !clean.includes(':')) {
    throw new Error(`Invalid IP address: "${ip}".`);
  }
  return clean;
}

/**
 * Validates a domain name string (strips protocol/trailing slashes).
 */
export function validateDomain(domain: string): string {
  return domain.trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '').toLowerCase();
}

/**
 * Converts an n8n dateTime parameter value into a strict RFC3339 timestamp. n8n's dateTime
 * picker returns local-time strings with no timezone designator (e.g. "2026-08-04T00:00:00"),
 * which several GTI endpoints reject as invalid RFC3339 - this always yields a UTC "Z" suffix.
 */
export function toRfc3339(value: string): string {
  const date = new Date(value);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid timestamp: "${value}". Expected a valid date/time.`);
  }
  return date.toISOString();
}

/**
 * Converts an n8n dateTime parameter value (ISO 8601 string) into the GTI hourly threat list
 * timestamp format: YYYYMMDDHH, in UTC. Minutes/seconds are truncated - the API only resolves
 * to the hour.
 */
export function formatHourlyTimestamp(value: string): string {
  const date = new Date(value);
  if (isNaN(date.getTime())) {
    throw new Error(`Invalid timestamp: "${value}". Expected a valid date/time.`);
  }

  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');

  return `${yyyy}${mm}${dd}${hh}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Scan & analysis polling
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Polls the GTI analysis endpoint until the analysis status is 'completed'
 * or the timeout is reached.
 */
export async function pollAnalysis(
  context: IExecuteFunctions,
  analysisId: string,
  isPrivate: boolean,
  options: IScanOptions,
  itemIndex: number,
): Promise<IAnalysisResult> {
  const { pollInterval, timeout } = options;
  const endpoint = isPrivate ? `/private/analyses/${analysisId}` : `/analyses/${analysisId}`;
  const startTime = Date.now();
  const pollMs = Math.max(pollInterval * 1000, 5000); // min 5 seconds
  const timeoutMs = timeout * 1000;
  const resource = isPrivate ? Resource.PrivateScanning : Resource.PublicScanning;

  while (true) {
    const response = (await apiRequest.call(context, {
      method: 'GET',
      endpoint,
    }, resource)) as { data: IAnalysisResult; meta?: IAnalysisResult['meta'] };

    const analysis = response.data;

    if (analysis.attributes.status === 'completed') {
      return response.meta ? { ...analysis, meta: response.meta } : analysis;
    }

    // Check timeout
    if (Date.now() - startTime > timeoutMs) {
      throw new NodeOperationError(
        context.getNode(),
        `Analysis ${analysisId} did not complete within ${timeout} seconds. Last status: ${analysis.attributes.status}`,
        { itemIndex, description: 'Increase the timeout value in the scan options, or check the GTI dashboard for the analysis status.' },
      );
    }

    // Wait before next poll
    await sleep(pollMs);
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Binary data helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Reads binary data from an n8n item and returns it as a Buffer with filename.
 */
export async function readBinaryData(
  context: IExecuteFunctions,
  itemIndex: number,
  binaryPropertyName: string,
): Promise<{ buffer: Buffer; fileName: string; mimeType: string }> {
  const binaryData = context.helpers.assertBinaryData(itemIndex, binaryPropertyName);
  const buffer = await context.helpers.getBinaryDataBuffer(itemIndex, binaryPropertyName);
  return {
    buffer,
    fileName: binaryData.fileName ?? 'file',
    mimeType: binaryData.mimeType ?? 'application/octet-stream',
  };
}

// ─────────────────────────────────────────────────────────────────────────────
// Response formatting
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Normalizes a paginated GTI list response to an array of flat objects
 * merging `id`, `type`, and `attributes` into each item while preserving `meta`.
 */
export function flattenGtiObjects(
  data: unknown,
  meta?: unknown,
): IDataObject[] {
  if (typeof data === 'object' && data !== null && 'data' in data) {
    const obj = data as { data: unknown; meta?: unknown };
    return flattenGtiObjects(obj.data, meta ?? obj.meta);
  }
  if (!Array.isArray(data)) {
    return [flattenSingleObject(data, meta)];
  }
  return data.map((item) => flattenSingleObject(item, meta));
}

/**
 * Flattens a single GTI object `{ id, type, attributes, ... }` into a flat dict.
 * Preserves `meta` (such as `file_info` in analysis responses) and all other top-level fields.
 */
export function flattenSingleObject(item: unknown, meta?: unknown): IDataObject {
  if (typeof item !== 'object' || item === null) {
    return { value: item as string | number | boolean, ...(meta !== undefined ? { meta: meta as IDataObject } : {}) } as IDataObject;
  }
  const obj = item as IDataObject;

  // Handle full response object wrapper { data: { ... }, meta: { ... } }
  if (
    'data' in obj &&
    typeof obj.data === 'object' &&
    obj.data !== null &&
    !Array.isArray(obj.data)
  ) {
    const responseMeta = meta !== undefined ? meta : obj.meta;
    const { data: dataContent, ...responseRest } = obj;
    delete responseRest.meta;
    const flattenedData = flattenSingleObject(dataContent, responseMeta);
    return {
      ...responseRest,
      ...flattenedData,
    } as IDataObject;
  }

  const { id, type, attributes, meta: itemMeta, ...rest } = obj;
  const finalMeta = meta !== undefined ? meta : itemMeta;

  return {
    ...(id !== undefined ? { id } : {}),
    ...(type !== undefined ? { type } : {}),
    ...(typeof attributes === 'object' && attributes !== null ? (attributes as IDataObject) : {}),
    ...rest,
    ...(finalMeta !== undefined ? { meta: finalMeta as IDataObject } : {}),
  } as IDataObject;
}

// ─────────────────────────────────────────────────────────────────────────────
// URL builder utility
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Builds a GTI widget URL for a given IOC.
 */
export function buildWidgetUrl(
  iocType: string,
  iocId: string,
  options: { width?: number; height?: number; theme?: string } = {},
): string {
  const { width = 400, height = 200, theme = 'light' } = options;
  const base = 'https://www.virustotal.com/ui/widget';
  const params = new URLSearchParams({
    type: iocType,
    id: iocId,
    theme,
    w: String(width),
    h: String(height),
  });
  return `${base}?${params.toString()}`;
}

// ─────────────────────────────────────────────────────────────────────────────
// Simplify option
// ─────────────────────────────────────────────────────────────────────────────

/**
 * `gti_assessment` is a deeply nested object (contributing_factors, gti_description_cards, etc.)
 * - flatten it down to the 3 leaf values that are actually useful in a simplified view. Raw shape
 * is `{ verdict: { value }, severity: { value }, threat_score: { value }, ... }`.
 */
function simplifyGtiAssessment(gtiAssessment: unknown): IDataObject | null {
  if (!gtiAssessment || typeof gtiAssessment !== 'object') return null;
  const g = gtiAssessment as IDataObject;
  const verdict = (g.verdict as IDataObject) ?? {};
  const severity = (g.severity as IDataObject) ?? {};
  const threatScore = (g.threat_score as IDataObject) ?? {};
  return {
    verdict: verdict.value ?? null,
    severity: severity.value ?? null,
    threat_score: threatScore.value ?? null,
  };
}

/** Shared field lookup for the simplify* functions below - flattens `gti_assessment`, passes everything else through as-is. */
function resolveAttributeField(attributes: IDataObject, field: string): IDataObject[keyof IDataObject] {
  if (field === 'gti_assessment') {
    return simplifyGtiAssessment(attributes.gti_assessment);
  }
  return attributes[field] !== undefined ? attributes[field] : null;
}

/**
 * Flattens an already-unwrapped JSON:API object's `attributes` up to its own top level, so a raw
 * (non-Simplify) node output has attribute fields (e.g. `last_analysis_stats`, `reputation`)
 * directly on the object instead of nested under `attributes`. `id`/`type`/`links`/`relationships`
 * etc. win on name collision, since attributes is spread first.
 */
export function flattenAttributes(obj: IDataObject): IDataObject {
  const attributes = obj.attributes as IDataObject | undefined;
  if (!attributes) return obj;
  const rest = { ...obj };
  delete rest.attributes;
  return { ...attributes, ...rest };
}

/**
 * Unwraps a VT-style JSON:API response (`{ data: { id, type, links, attributes: {...} }, meta?:
 * {...} }`) down to a single flat object, so a raw (non-Simplify) node output has `id`/`type`/
 * `links`/attribute fields all at the top level instead of nested under redundant `data`/
 * `attributes` keys. A sibling top-level `meta` (e.g. url_info/file_info on analysis responses)
 * is merged in alongside them rather than dropped.
 */
export function unwrapJsonApiData(response: IDataObject): IDataObject {
  const data = response.data as IDataObject | undefined;
  if (!data) return flattenAttributes(response);
  const unwrapped = response.meta !== undefined ? { ...data, meta: response.meta } : data;
  return flattenAttributes(unwrapped);
}

/**
 * Extracts `id` (unless `includeId` is false) plus the requested `attributes` fields from a
 * VT-style JSON:API IOC report (`{ data: { id, type, attributes: {...} } }`) for the "Simplify"
 * node option on IP/Domain/URL/File reports. Pair with an `attributes=<fields>` query param on
 * the request so the API itself only returns these fields. A field the API didn't return for this
 * IOC (e.g. no `tags` set) is still included, as `null`, so the output always has a consistent,
 * predictable shape.
 */
export function simplifyIocAttributes(
  response: unknown,
  fields: string[],
  options: { includeId?: boolean } = {},
): IDataObject {
  const data = (response as IDataObject).data as IDataObject;
  const attributes = (data.attributes as IDataObject) ?? {};

  const simplified: IDataObject = options.includeId === false ? {} : { id: data.id };
  for (const field of fields) {
    simplified[field] = resolveAttributeField(attributes, field);
  }
  return simplified;
}

/**
 * Simplifies an ASM alert/issue for the "Simplify" node option. Both getAllAsmAlerts items and
 * getAsmAlert's `result` carry severity/status/confidence/category under `summary`.
 */
export function simplifyAsmAlert(alert: IDataObject): IDataObject {
  const summary = (alert.summary as IDataObject) ?? {};
  return {
    uid: alert.uid ?? null,
    name: alert.pretty_name ?? null,
    entity_name: alert.entity_name ?? null,
    entity_type: alert.entity_type ?? null,
    severity: summary.severity ?? null,
    status: summary.status ?? null,
    confidence: summary.confidence ?? null,
    category: summary.category ?? null,
    first_seen: alert.first_seen ?? null,
    last_seen: alert.last_seen ?? null,
  };
}

/**
 * Simplifies a DTM alert for the "Simplify" node option. Both getAllDtmAlerts and getDtmAlert
 * return this same flat shape.
 */
export function simplifyDtmAlert(alert: IDataObject): IDataObject {
  return {
    id: alert.id ?? null,
    monitor_id: alert.monitor_id ?? null,
    title: alert.title ?? null,
    status: alert.status ?? null,
    alert_type: alert.alert_type ?? null,
    severity: alert.severity ?? null,
    indicator_mscore: alert.indicator_mscore ?? null,
    confidence: alert.confidence ?? null,
    created_at: alert.created_at ?? null,
    updated_at: alert.updated_at ?? null,
  };
}

/** Simplifies an RS alert for the "Simplify" node option. */
export function simplifyRsAlert(alert: IDataObject): IDataObject {
  const severityAnalysis = (alert.severityAnalysis as IDataObject) ?? {};
  const priorityAnalysis = (alert.priorityAnalysis as IDataObject) ?? {};
  return {
    name: alert.name ?? null,
    displayName: alert.displayName ?? null,
    state: alert.state ?? null,
    severityLevel: severityAnalysis.severityLevel ?? null,
    priorityLevel: priorityAnalysis.priorityLevel ?? null,
    findingCount: alert.findingCount ?? null,
  };
}

/** Simplifies an RS finding for the "Simplify" node option. */
export function simplifyRsFinding(finding: IDataObject): IDataObject {
  const severityAnalysis = (finding.severityAnalysis as IDataObject) ?? {};
  return {
    name: finding.name ?? null,
    displayName: finding.displayName ?? null,
    severity: finding.severity ?? null,
    severityLevel: severityAnalysis.severityLevel ?? null,
    provider: finding.provider ?? null,
  };
}

/**
 * Simplifies a threat-list IoC entry (JSON format only - CSV/MISP/STIX are raw strings with
 * nothing to simplify) for the "Simplify" node option. Same `{ id, type, attributes }` shape as
 * an IOC Enrichment report, just without the `{ data: {...} }` envelope.
 */
const THREAT_LIST_SIMPLIFIED_FIELDS = [
  'meaningful_name',
  'md5',
  'gti_assessment',
  'last_analysis_stats',
  'positives',
  'tags',
  'type_tags',
  'first_submission_date',
];

export function simplifyThreatListIoc(ioc: IDataObject): IDataObject {
  // Each item is JSON:API-wrapped one level deeper than a plain IOC report - the real
  // id/type/attributes live under `data`, not on the item itself.
  const data = (ioc.data as IDataObject) ?? ioc;
  const attributes = (data.attributes as IDataObject) ?? {};
  const simplified: IDataObject = { id: data.id ?? null, type: data.type ?? null };
  for (const field of THREAT_LIST_SIMPLIFIED_FIELDS) {
    simplified[field] = resolveAttributeField(attributes, field);
  }
  return simplified;
}

/**
 * Simplifies a scan analysis result (`{ data: { id, type, attributes: {...} }, meta?: {...} }`)
 * for the "Simplify" node option on Get Analysis / Get Private Analysis. `meta` (url_info/
 * file_info - identifies what was actually analyzed) is preserved as-is rather than counted
 * against the field budget, same treatment as `id`/`type`. A field the API didn't return is
 * still included, as `null`.
 */
export function simplifyAnalysis(response: IDataObject, fields: string[]): IDataObject {
  const data = (response.data as IDataObject) ?? {};
  const attributes = (data.attributes as IDataObject) ?? {};

  const simplified: IDataObject = { id: data.id ?? null, type: data.type ?? null };
  for (const field of fields) {
    simplified[field] = resolveAttributeField(attributes, field);
  }
  if (response.meta !== undefined) simplified.meta = response.meta;
  return simplified;
}

/**
 * Simplifies an IoC Stream notification entry (same `{ id, type, attributes }` shape as an IOC
 * Enrichment report, just without the `{ data: {...} }` envelope) for the "Simplify" node option
 * on Get IoC Stream. Entries can be any IOC type (file/domain/url/
 * ip_address), so the field list favors ones present across most types; a field the API didn't
 * return for a given entry's type is still included, as `null`.
 */
const IOC_STREAM_SIMPLIFIED_FIELDS = [
  'gti_assessment',
  'last_analysis_stats',
  'threat_severity',
  'meaningful_name',
  'categories',
  'reputation',
  'total_votes',
  'tags',
];

export function simplifyIocStreamItem(item: IDataObject): IDataObject {
  const attributes = (item.attributes as IDataObject) ?? {};
  const simplified: IDataObject = { id: item.id ?? null, type: item.type ?? null };
  for (const field of IOC_STREAM_SIMPLIFIED_FIELDS) {
    simplified[field] = resolveAttributeField(attributes, field);
  }
  return simplified;
}

/**
 * Simplifies a vulnerability collection item (already unwrapped `{ id, type, attributes }`, not
 * the full `{ data: {...} }` response envelope) for the "Simplify" node option. Unlike other IOC
 * types, the output `id` is `attributes.cve_id` (e.g. "CVE-2021-44228") - the collection's own
 * `id` (e.g. "vulnerability--cve-2021-44228") is not user-facing. A field the API didn't return
 * is still included, as `null`, so the output always has a consistent, predictable shape.
 */
export function simplifyVulnerabilityItem(item: IDataObject, fields: string[]): IDataObject {
  const attributes = (item.attributes as IDataObject) ?? {};

  const simplified: IDataObject = { id: attributes.cve_id ?? null };
  for (const field of fields) {
    simplified[field] = resolveAttributeField(attributes, field);
  }
  return simplified;
}

// ─────────────────────────────────────────────────────────────────────────────
// Pagination query builder
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Builds query string parameters for VT paginated endpoints.
 */
export function buildPaginationQs(
  limit?: number,
  cursor?: string,
  extraQs?: Record<string, string | number | boolean>,
): Record<string, string | number | boolean> {
  const qs: Record<string, string | number | boolean> = { ...extraQs };
  if (limit !== undefined && limit > 0) {
    qs['limit'] = Math.min(limit, 40); // VT max = 40 per page
  }
  if (cursor) {
    qs['cursor'] = cursor;
  }
  return qs;
}
