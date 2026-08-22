import {
  IExecuteFunctions,
  IHookFunctions,
  ILoadOptionsFunctions,
  IHttpRequestMethods,
  IHttpRequestOptions,
  NodeApiError,
  NodeOperationError,
  JsonObject,
} from 'n8n-workflow';
import {
  VT_BASE_URL,
  GTI_BASE_URL,
  GTI_RESOURCES,
  Resource,
  IRequestOptions,
  IPaginationOptions,
  IPrivateScanUploadOptions,
} from '../interfaces';

// ─────────────────────────────────────────────────────────────────────────────
// Constants, Types & Token Cache
// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_USER_AGENT =
  'GoogleThreatIntelligence-n8n/1.0 (n8n-nodes-google-threat-intelligence)';
const DEFAULT_X_TOOL = 'n8n-google-threat-intelligence';

type ExecutionContext = IExecuteFunctions | IHookFunctions | ILoadOptionsFunctions;

interface CachedToken {
  accessToken: string;
  expiresAt: number; // unix ms
}

const tokenCache = new Map<string, CachedToken>();

/**
 * Exchanges a GTI API key for an OAuth 2.0 access token via the GTI IDP endpoint.
 * Caches tokens until 60 seconds before expiration.
 */
export async function getGtiAccessToken(
  context: ExecutionContext,
  apiKey: string,
): Promise<string> {
  const now = Date.now();
  const cached = tokenCache.get(apiKey);
  if (cached && cached.expiresAt > now + 60000) {
    return cached.accessToken;
  }

  try {
    const response = (await context.helpers.httpRequest({
      method: 'POST',
      url: 'https://idp.prod.identity.proactive.virustotal.com/realms/master/exchange/api-key',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'User-Agent': DEFAULT_USER_AGENT,
        'x-tool': DEFAULT_X_TOOL,
      },
      body: {
        api_key: apiKey,
      },
      timeout: 120000,
      json: true,
    })) as { access_token?: string; expires_in?: number };

    if (!response || !response.access_token) {
      throw new Error('No access_token returned from IDP token exchange response.');
    }

    const expiresInMs = (response.expires_in ?? 3600) * 1000;
    tokenCache.set(apiKey, {
      accessToken: response.access_token,
      expiresAt: now + expiresInMs,
    });

    return response.access_token;
  } catch (error: unknown) {
    const err = error as Error;
    throw new NodeOperationError(
      context.getNode(),
      `GTI OAuth token exchange did not complete: ${err.message || String(error)}`,
      {
        description:
          'Ensure your GTI API key is valid and authorized for Google Threat Intelligence APIs.',
      },
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Error mapping
// ─────────────────────────────────────────────────────────────────────────────

const HTTP_ERROR_MESSAGES: Record<number, string> = {
  400: 'Bad Request — the request was malformed or contained invalid parameters.',
  401: 'Unauthorized — your API key or OAuth token is invalid or expired. Check your credentials.',
  403: 'Forbidden — your request was rejected by the GTI API. Ensure valid credentials, Project ID, and User-Agent are provided.',
  404: 'Not Found — the requested resource does not exist in the Google Threat Intelligence database.',
  409: 'Conflict — the resource already exists or there is a state conflict.',
  429: 'Too Many Requests — you have exceeded the API rate limit. Consider increasing the poll interval or upgrading your API plan.',
  500: 'Internal Server Error — the GTI API encountered an unexpected issue. Please retry.',
  502: 'Bad Gateway — the GTI API returned an invalid response from an upstream server.',
  503: 'Service Unavailable — the GTI API is temporarily unavailable. Please retry later.',
  504: 'Gateway Timeout — the request timed out waiting for the GTI API to respond.',
};

/**
 * Builds a clean NodeApiError from a resolved HTTP response, given its status code and however
 * far the body could be parsed. Handles three distinct shapes uniformly:
 *  - a structured `{ error: { code, message } }` JSON body (the API's own error format)
 *  - a JSON body with no `error` field (unexpected shape, but still valid JSON)
 *  - a non-JSON body (e.g. an HTML error page from a gateway/proxy in front of the API)
 */
function buildApiError(
  context: ExecutionContext,
  statusCode: number,
  apiErrorField: { code?: string; message?: string } | undefined,
  isJson: boolean,
  rawBody: unknown,
): NodeApiError {
  const friendlyMessage = HTTP_ERROR_MESSAGES[statusCode] || `HTTP ${statusCode} response from GTI API.`;

  if (apiErrorField) {
    return new NodeApiError(context.getNode(), { error: apiErrorField } as unknown as JsonObject, {
      message: apiErrorField.message || friendlyMessage,
      description: `GTI API code${apiErrorField.code ? `: ${apiErrorField.code}` : ''}`,
      httpCode: String(statusCode),
    });
  }

  if (!isJson) {
    const snippet =
      typeof rawBody === 'string' ? rawBody.slice(0, 200).replace(/\s+/g, ' ').trim() : '';
    return new NodeApiError(context.getNode(), { statusCode, body: snippet } as unknown as JsonObject, {
      message: friendlyMessage,
      description:
        'The GTI API returned a non-JSON response (typically an invalid resource path/ID or an upstream gateway issue), not a structured API response.' +
        (snippet ? ` Response started with: "${snippet}"` : ''),
      httpCode: String(statusCode),
    });
  }

  return new NodeApiError(context.getNode(), (rawBody as JsonObject) ?? ({} as JsonObject), {
    message: friendlyMessage,
    httpCode: String(statusCode),
  });
}

// ─────────────────────────────────────────────────────────────────────────────
// Core request helper
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Makes an authenticated request to the GTI/VT API.
 * Handles OAuth 2.0 token exchange and x-goog-user-project for GTI endpoints.
 * Handles x-apikey for VirusTotal v3 endpoints.
 * Always sets explicit User-Agent and x-tool headers by default across all endpoints.
 */
export async function apiRequest(
  this: ExecutionContext,
  options: IRequestOptions,
  resource?: Resource,
): Promise<unknown> {
  const {
    method,
    endpoint,
    body,
    qs,
    useGtiBase = false,
    isFormData = false,
    formUrlEncoded = false,
    returnFullResponse = false,
    fullUrl,
  } = options;

  // Determine base URL
  const isGtiResource =
    useGtiBase || (resource !== undefined && GTI_RESOURCES.includes(resource));
  const baseUrl = isGtiResource ? GTI_BASE_URL : VT_BASE_URL;

  // Retrieve credentials
  const credentials = await this.getCredentials('googleThreatIntelligenceApi');
  const apiKey = (credentials.apiKey as string) || '';
  const credentialProjectId = (credentials.projectId as string) || '';
  const projectId = options.projectId || credentialProjectId;

  const headers: Record<string, string> = {
    Accept: 'application/json',
    'User-Agent': DEFAULT_USER_AGENT,
    'x-tool': DEFAULT_X_TOOL,
  };

  if (formUrlEncoded) {
    headers['Content-Type'] = 'application/x-www-form-urlencoded';
  } else if (!isFormData) {
    headers['Content-Type'] = 'application/json';
  }

  if (isGtiResource) {
    const accessToken = await getGtiAccessToken(this, apiKey);
    headers['Authorization'] = `Bearer ${accessToken}`;
    if (projectId) {
      headers['x-goog-user-project'] = projectId;
    }
  } else {
    headers['x-apikey'] = apiKey;
  }

  if (options.headers) {
    Object.assign(headers, options.headers);
  }

  const requestOptions: IHttpRequestOptions = {
    method: method as IHttpRequestMethods,
    url: fullUrl || `${baseUrl}${endpoint}`,
    // A fullUrl already has all query params baked in from the Link header.
    qs: fullUrl ? undefined : (qs as Record<string, string | number | boolean | string[] | number[] | boolean[]>),
    headers,
    // Always fetch the full response internally (regardless of what the caller asked for) so we
    // always have a real HTTP status code to classify errors by - ignoreHttpStatusErrors means
    // httpRequest never throws on 4xx/5xx, so without this there is no statusCode available at
    // all for classifying errors.
    returnFullResponse: true,
    ignoreHttpStatusErrors: true,
    timeout: 120000,
    // json:true also drives request-body serialization; disable it for the form-urlencoded
    // case since the body is already an encoded string. Response parsing is unaffected -
    // the code below already handles a raw string response via JSON.parse as a fallback.
    json: !formUrlEncoded,
  };

  if (body !== undefined) {
    requestOptions.body =
      formUrlEncoded && body && typeof body === 'object'
        ? new URLSearchParams(body as Record<string, string>).toString()
        : body;
  }

  // Retry loop with exponential backoff
  const MAX_RETRIES = 3;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    let fullResp: { body: unknown; headers: Record<string, unknown>; statusCode: number };
    try {
      fullResp = (await this.helpers.httpRequest(requestOptions)) as typeof fullResp;
    } catch (error: unknown) {
      // A genuine transport-level failure (DNS, timeout, connection reset) - there is no HTTP
      // response at all here, so nothing to classify by status code; retry transient failures,
      // otherwise surface as-is.
      if (attempt < MAX_RETRIES) {
        const delay = (attempt + 1) * 5000;
        await sleep(delay);
        lastError = new NodeOperationError(
          this.getNode(),
          error instanceof Error ? error : new Error(String(error)),
          { description: `Attempt ${attempt + 1}/${MAX_RETRIES + 1} — retrying after ${delay / 1000}s` },
        );
        continue;
      }
      throw new NodeOperationError(
        this.getNode(),
        error instanceof Error ? error : new Error(String(error)),
        { description: 'Could not reach the GTI API (network/timeout).' },
      );
    }

    const { statusCode } = fullResp;
    const rawBody = fullResp.body;
    let parsedBody: unknown;
    let isJson = true;
    if (typeof rawBody === 'string') {
      try {
        parsedBody = rawBody.trim() === '' ? undefined : JSON.parse(rawBody);
      } catch {
        isJson = false;
      }
    } else {
      parsedBody = rawBody;
    }

    const apiErrorField =
      isJson && parsedBody && typeof parsedBody === 'object' && 'error' in (parsedBody as object)
        ? (parsedBody as { error: { code?: string; message?: string } }).error
        : undefined;
    const isSuccess = statusCode >= 200 && statusCode < 300;

    if (isSuccess && !apiErrorField) {
      // A successful non-JSON body (e.g. CSV/STIX/MISP export formats from the threat list
      // endpoints) falls back to the raw string, since parsedBody is undefined in that case.
      if (returnFullResponse) {
        return { body: isJson ? parsedBody : rawBody, headers: fullResp.headers, statusCode };
      }
      return isJson ? parsedBody : rawBody;
    }

    // Retry on rate limit (429) and server errors (5xx) with 5s, 10s, 15s stepped delays
    if ((statusCode === 429 || statusCode >= 500) && attempt < MAX_RETRIES) {
      const delay = (attempt + 1) * 5000;
      await sleep(delay);
      lastError = buildApiError(this, statusCode, apiErrorField, isJson, rawBody);
      continue;
    }

    throw buildApiError(this, statusCode, apiErrorField, isJson, rawBody);
  }

  // All retries exhausted
  throw lastError ?? new NodeOperationError(this.getNode(), new Error('All retry attempts were unsuccessful.'));
}

// ─────────────────────────────────────────────────────────────────────────────
// Paginated request helper
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Fetches all pages of a paginated GTI endpoint using cursor-based pagination.
 * Returns a flat array of all items from `data`.
 */
export async function apiRequestAllItems(
  this: ExecutionContext,
  options: IRequestOptions,
  paginationOptions: IPaginationOptions,
  resource?: Resource,
): Promise<unknown[]> {
  const { limit, returnAll = false } = paginationOptions;

  const allItems: unknown[] = [];
  let cursor: string | undefined = paginationOptions.cursor;
  let fetchedCount = 0;
  const maxItems = returnAll ? Infinity : (limit ?? 100);

  do {
    const qs: Record<string, string | number | boolean> = {
      ...(options.qs ?? {}),
      limit: Math.min(maxItems - fetchedCount, 40), // VT max page size = 40
    };
    if (cursor) {
      qs['cursor'] = cursor;
    }

    const response = (await apiRequest.call(this, { ...options, qs }, resource)) as {
      data?: unknown[];
      meta?: { cursor?: string };
    };

    const items = response?.data ?? [];
    if (!Array.isArray(items)) {
      allItems.push(items);
      break;
    }

    allItems.push(...items);
    fetchedCount += items.length;
    cursor = response?.meta?.cursor;

    // Stop if we have enough or no more pages
    if (fetchedCount >= maxItems || !cursor || items.length === 0) {
      break;
    }
  } while (true);

  return allItems;
}

// ─────────────────────────────────────────────────────────────────────────────
// Multipart file upload
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Uploads a file to the GTI API using multipart/form-data.
 * Supports large file uploads via the /files/upload_url endpoint for files > 32MB.
 * Supports full Private Scanning options (password, command_line, disable_sandbox, enable_internet, etc.)
 */
export async function uploadFile(
  this: IExecuteFunctions,
  fileBuffer: Buffer,
  fileName: string,
  isPrivate: boolean,
  itemIndex: number,
  uploadOptions?: IPrivateScanUploadOptions | string,
): Promise<unknown> {
  const options: IPrivateScanUploadOptions =
    typeof uploadOptions === 'string' ? { password: uploadOptions } : (uploadOptions ?? {});

  // Check file size — GTI requires /files/upload_url for > 32MB
  const MAX_DIRECT_SIZE = 32 * 1024 * 1024; // 32 MB

  let uploadEndpoint = isPrivate ? '/private/files' : '/files';

  if (fileBuffer.byteLength > MAX_DIRECT_SIZE) {
    // Get a one-time upload URL
    const uploadUrlResponse = (await apiRequest.call(this, {
      method: 'GET',
      endpoint: isPrivate ? '/private/files/upload_url' : '/files/upload_url',
    })) as { data: string };

    uploadEndpoint = uploadUrlResponse.data; // Full URL returned
  }

  // Build FormData using native Node 18+ standard FormData and Blob
  const form = new FormData();
  form.append('file', new Blob([fileBuffer]), fileName);

  if (options.password?.trim()) {
    form.append('password', options.password.trim());
  }
  if (options.commandLine?.trim()) {
    form.append('command_line', options.commandLine.trim());
  }
  if (options.disableSandbox !== undefined) {
    form.append('disable_sandbox', String(options.disableSandbox));
  }
  if (options.enableInternet !== undefined) {
    form.append('enable_internet', String(options.enableInternet));
  }
  if (options.interceptTls !== undefined) {
    form.append('intercept_tls', String(options.interceptTls));
  }
  if (options.retentionPeriodDays !== undefined) {
    form.append('retention_period_days', String(options.retentionPeriodDays));
  }
  if (options.storageRegion) {
    form.append('storage_region', options.storageRegion);
  }
  if (options.interactionSandbox) {
    form.append('interaction_sandbox', options.interactionSandbox);
  }
  if (options.interactionTimeout !== undefined) {
    form.append('interaction_timeout', String(options.interactionTimeout));
  }
  if (options.locale) {
    form.append('locale', options.locale);
  }

  const credentials = await this.getCredentials('googleThreatIntelligenceApi');
  const apiKey = (credentials.apiKey as string) || '';

  try {
    const response = await this.helpers.httpRequest({
      method: 'POST',
      url: uploadEndpoint.startsWith('http')
        ? uploadEndpoint
        : `${VT_BASE_URL}${uploadEndpoint}`,
      body: form,
      headers: {
        'x-apikey': apiKey,
        Accept: 'application/json',
        'User-Agent': DEFAULT_USER_AGENT,
        'x-tool': DEFAULT_X_TOOL,
      },
      timeout: 120000,
      json: true,
    });

    const parsed = typeof response === 'string' ? JSON.parse(response) : response;

    if (parsed?.error) {
      throw new NodeApiError(this.getNode(), parsed as unknown as JsonObject, {
        message: parsed.error.message,
        description: `GTI file upload code: ${parsed.error.code}`,
        itemIndex,
      });
    }

    return parsed;
  } catch (error: unknown) {
    if (error instanceof NodeApiError || error instanceof NodeOperationError) throw error;
    throw new NodeOperationError(
      this.getNode(),
      error instanceof Error ? error : new Error(String(error)),
      { itemIndex, description: 'Could not upload file to GTI API.' },
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Utilities
// ─────────────────────────────────────────────────────────────────────────────

/** Sleep for `ms` milliseconds (for retry backoff). */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
