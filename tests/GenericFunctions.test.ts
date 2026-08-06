import {
  encodeUrlForVt,
  validateHash,
  validateIp,
  validateDomain,
  flattenSingleObject,
  flattenGtiObjects,
  buildWidgetUrl,
  buildPaginationQs,
  getProjectId,
} from '../nodes/GoogleThreatIntelligence/helpers/utils';
import { apiRequest, uploadFile } from '../nodes/GoogleThreatIntelligence/transport';
import { testGoogleThreatIntelligenceApi } from '../nodes/GoogleThreatIntelligence/GoogleThreatIntelligence.node';

// ─────────────────────────────────────────────────────────────────────────────
// encodeUrlForVt
// ─────────────────────────────────────────────────────────────────────────────

describe('encodeUrlForVt', () => {
  it('encodes a plain URL to URL-safe base64 without padding', () => {
    const result = encodeUrlForVt('http://example.com');
    // Should not contain +, /, or trailing =
    expect(result).not.toMatch(/[+/=]/);
  });

  it('auto-prepends http:// if no protocol given', () => {
    const withProtocol = encodeUrlForVt('http://example.com');
    const withoutProtocol = encodeUrlForVt('example.com');
    // Without protocol should prepend http://
    expect(withoutProtocol).toBe(encodeUrlForVt('http://example.com'));
    expect(withProtocol).toBe(withoutProtocol);
  });

  it('produces stable output for the same URL', () => {
    const a = encodeUrlForVt('https://virustotal.com/test?q=1');
    const b = encodeUrlForVt('https://virustotal.com/test?q=1');
    expect(a).toBe(b);
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// validateHash
// ─────────────────────────────────────────────────────────────────────────────

describe('validateHash', () => {
  it('accepts valid MD5 (32 hex chars)', () => {
    const md5 = 'd41d8cd98f00b204e9800998ecf8427e';
    expect(() => validateHash(md5)).not.toThrow();
    expect(validateHash(md5)).toBe(md5);
  });

  it('accepts valid SHA1 (40 hex chars)', () => {
    const sha1 = 'da39a3ee5e6b4b0d3255bfef95601890afd80709';
    expect(() => validateHash(sha1)).not.toThrow();
  });

  it('accepts valid SHA256 (64 hex chars)', () => {
    const sha256 = 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
    expect(() => validateHash(sha256)).not.toThrow();
  });

  it('normalizes to lowercase', () => {
    const upper = 'D41D8CD98F00B204E9800998ECF8427E';
    expect(validateHash(upper)).toBe(upper.toLowerCase());
  });

  it('throws for invalid hash', () => {
    expect(() => validateHash('not-a-hash')).toThrow();
    expect(() => validateHash('abc123')).toThrow();
    expect(() => validateHash('')).toThrow();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// validateIp
// ─────────────────────────────────────────────────────────────────────────────

describe('validateIp', () => {
  it('accepts valid IPv4 addresses', () => {
    expect(() => validateIp('8.8.8.8')).not.toThrow();
    expect(validateIp('  1.1.1.1  ')).toBe('1.1.1.1');
  });

  it('accepts IPv6 addresses', () => {
    expect(() => validateIp('2001:4860:4860::8888')).not.toThrow();
  });

  it('trims whitespace', () => {
    expect(validateIp('  8.8.8.8  ')).toBe('8.8.8.8');
  });

  it('throws for obviously invalid IP', () => {
    expect(() => validateIp('not-an-ip')).toThrow();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// validateDomain
// ─────────────────────────────────────────────────────────────────────────────

describe('validateDomain', () => {
  it('strips http:// prefix', () => {
    expect(validateDomain('http://example.com')).toBe('example.com');
  });

  it('strips https:// prefix', () => {
    expect(validateDomain('https://example.com/path')).toBe('example.com');
  });

  it('lowercases the domain', () => {
    expect(validateDomain('EXAMPLE.COM')).toBe('example.com');
  });

  it('trims whitespace', () => {
    expect(validateDomain('  example.com  ')).toBe('example.com');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// flattenSingleObject
// ─────────────────────────────────────────────────────────────────────────────

describe('flattenSingleObject', () => {
  it('merges id, type, and attributes into a flat object', () => {
    const input = {
      id: 'test-id',
      type: 'ip_address',
      attributes: {
        country: 'US',
        asn: 15169,
      },
    };
    const result = flattenSingleObject(input);
    expect(result).toEqual({
      id: 'test-id',
      type: 'ip_address',
      country: 'US',
      asn: 15169,
    });
  });

  it('preserves top-level meta containing file_info from VT analysis response', () => {
    const input = {
      data: {
        id: 'u-123456',
        type: 'analysis',
        attributes: {
          status: 'completed',
          stats: { harmless: 70, malicious: 0 },
        },
      },
      meta: {
        file_info: {
          sha256: '50d04473f217e2ffbdfa3e7e7df3264c62609ebb3a0ca241a7e4c727f12cd888',
          md5: '22ee57f3ad0155b32baa61c02dd34894',
          sha1: '28ff4971ee3338fd96d1517ba7df1cd152b840e8',
          size: 8087,
        },
      },
    };

    const result = flattenSingleObject(input);
    expect(result).toEqual({
      id: 'u-123456',
      type: 'analysis',
      status: 'completed',
      stats: { harmless: 70, malicious: 0 },
      meta: {
        file_info: {
          sha256: '50d04473f217e2ffbdfa3e7e7df3264c62609ebb3a0ca241a7e4c727f12cd888',
          md5: '22ee57f3ad0155b32baa61c02dd34894',
          sha1: '28ff4971ee3338fd96d1517ba7df1cd152b840e8',
          size: 8087,
        },
      },
    });
  });

  it('handles null input gracefully', () => {
    const result = flattenSingleObject(null);
    expect(result).toEqual({ value: null });
  });

  it('handles primitive input', () => {
    const result = flattenSingleObject('hello');
    expect(result).toEqual({ value: 'hello' });
  });

  it('handles object without attributes', () => {
    const input = { id: 'x', type: 'file' };
    const result = flattenSingleObject(input);
    expect(result).toEqual({ id: 'x', type: 'file' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// flattenGtiObjects
// ─────────────────────────────────────────────────────────────────────────────

describe('flattenGtiObjects', () => {
  it('flattens an array of GTI objects', () => {
    const input = [
      { id: 'a', type: 'file', attributes: { name: 'foo.exe' } },
      { id: 'b', type: 'ip_address', attributes: { country: 'DE' } },
    ];
    const result = flattenGtiObjects(input);
    expect(result).toHaveLength(2);
    expect(result[0]).toEqual({ id: 'a', type: 'file', name: 'foo.exe' });
    expect(result[1]).toEqual({ id: 'b', type: 'ip_address', country: 'DE' });
  });

  it('wraps a non-array in a single-element array', () => {
    const input = { id: 'c', type: 'domain', attributes: { tld: 'com' } };
    const result = flattenGtiObjects(input);
    expect(result).toHaveLength(1);
    expect(result[0]).toEqual({ id: 'c', type: 'domain', tld: 'com' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// buildWidgetUrl
// ─────────────────────────────────────────────────────────────────────────────

describe('buildWidgetUrl', () => {
  it('builds a valid widget URL with defaults', () => {
    const url = buildWidgetUrl('ip', '8.8.8.8');
    expect(url).toContain('https://www.virustotal.com/ui/widget');
    expect(url).toContain('type=ip');
    expect(url).toContain('id=8.8.8.8');
    expect(url).toContain('theme=light');
    expect(url).toContain('w=400');
    expect(url).toContain('h=200');
  });

  it('respects custom options', () => {
    const url = buildWidgetUrl('file', 'abc123', { theme: 'dark', width: 600, height: 300 });
    expect(url).toContain('theme=dark');
    expect(url).toContain('w=600');
    expect(url).toContain('h=300');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// buildPaginationQs
// ─────────────────────────────────────────────────────────────────────────────

describe('buildPaginationQs', () => {
  it('builds qs with limit capped at 40', () => {
    const qs = buildPaginationQs(100);
    expect(qs['limit']).toBe(40);
  });

  it('uses the provided limit when <= 40', () => {
    const qs = buildPaginationQs(20);
    expect(qs['limit']).toBe(20);
  });

  it('includes cursor when provided', () => {
    const qs = buildPaginationQs(10, 'cursor-xyz');
    expect(qs['cursor']).toBe('cursor-xyz');
  });

  it('merges extra qs params', () => {
    const qs = buildPaginationQs(5, undefined, { filter: 'type:ip' });
    expect(qs['filter']).toBe('type:ip');
  });

  it('omits limit when 0 or undefined', () => {
    const qs = buildPaginationQs(0);
    expect(qs['limit']).toBeUndefined();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// getProjectId
// ─────────────────────────────────────────────────────────────────────────────

describe('getProjectId', () => {
  it('returns node parameter projectId when present', async () => {
    const context: any = {
      getNodeParameter: jest.fn().mockReturnValue('node-proj-id'),
      getCredentials: jest.fn().mockResolvedValue({ projectId: 'cred-proj-id' }),
      getNode: jest.fn().mockReturnValue({ name: 'GoogleThreatIntelligence' }),
    };

    const result = await getProjectId(context, 0);
    expect(result).toBe('node-proj-id');
  });

  it('falls back to credentials projectId when node parameter is empty', async () => {
    const context: any = {
      getNodeParameter: jest.fn().mockReturnValue(''),
      getCredentials: jest.fn().mockResolvedValue({ projectId: 'cred-proj-id' }),
      getNode: jest.fn().mockReturnValue({ name: 'GoogleThreatIntelligence' }),
    };

    const result = await getProjectId(context, 0);
    expect(result).toBe('cred-proj-id');
  });

  it('throws NodeOperationError when neither node param nor credentials contain projectId', async () => {
    const context: any = {
      getNodeParameter: jest.fn().mockReturnValue(''),
      getCredentials: jest.fn().mockResolvedValue({ projectId: '' }),
      getNode: jest.fn().mockReturnValue({ name: 'GoogleThreatIntelligence' }),
    };

    await expect(getProjectId(context, 0)).rejects.toThrow();
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// apiRequest retry policy (Fixed 15s delay)
// ─────────────────────────────────────────────────────────────────────────────

describe('apiRequest stepped retry policy', () => {
  let setTimeoutSpy: jest.SpyInstance;

  beforeEach(() => {
    setTimeoutSpy = jest
      .spyOn(global, 'setTimeout')
      .mockImplementation((fn: any) => {
        fn();
        return 0 as any;
      });
  });

  afterEach(() => {
    setTimeoutSpy.mockRestore();
  });

  it('retries up to 3 times with 5s, 10s, and 15s stepped delays on HTTP 429 rate limits', async () => {
    let attempts = 0;
    const context: any = {
      getCredentials: jest.fn().mockResolvedValue({ apiKey: 'dummy-api-key' }),
      getNode: jest.fn().mockReturnValue({ name: 'GoogleThreatIntelligence' }),
      helpers: {
        httpRequest: jest.fn().mockImplementation(() => {
          attempts++;
          return Promise.reject({ statusCode: 429, message: 'Too Many Requests' });
        }),
      },
    };

    await expect(
      apiRequest.call(context, { method: 'GET', endpoint: '/ip_addresses/8.8.8.8' }),
    ).rejects.toThrow();

    expect(attempts).toBe(4); // 1 initial attempt + 3 retries
    expect(setTimeoutSpy).toHaveBeenNthCalledWith(1, expect.any(Function), 5000);  // 1st retry: 5s
    expect(setTimeoutSpy).toHaveBeenNthCalledWith(2, expect.any(Function), 10000); // 2nd retry: 10s
    expect(setTimeoutSpy).toHaveBeenNthCalledWith(3, expect.any(Function), 15000); // 3rd retry: 15s
  });

  it('succeeds on first retry after 5s when recovering from an initial HTTP 500 error', async () => {
    let attempts = 0;
    const context: any = {
      getCredentials: jest.fn().mockResolvedValue({ apiKey: 'dummy-api-key' }),
      getNode: jest.fn().mockReturnValue({ name: 'GoogleThreatIntelligence' }),
      helpers: {
        httpRequest: jest.fn().mockImplementation(() => {
          attempts++;
          if (attempts === 1) {
            return Promise.resolve({
              statusCode: 500,
              headers: {},
              body: { error: { message: 'Internal Server Error' } },
            });
          }
          return Promise.resolve({ statusCode: 200, headers: {}, body: { data: { id: '8.8.8.8' } } });
        }),
      },
    };

    const response = await apiRequest.call(context, { method: 'GET', endpoint: '/ip_addresses/8.8.8.8' });
    expect(attempts).toBe(2); // 1 failed + 1 successful retry
    expect(setTimeoutSpy).toHaveBeenNthCalledWith(1, expect.any(Function), 5000); // 1st retry after 5s
    expect(response).toEqual({ data: { id: '8.8.8.8' } });
  });
});

describe('uploadFile', () => {
  it('constructs native FormData and sends file upload request correctly', async () => {
    let capturedOptions: any = null;
    const context: any = {
      getCredentials: jest.fn().mockResolvedValue({ apiKey: 'dummy-api-key' }),
      getNode: jest.fn().mockReturnValue({ name: 'GoogleThreatIntelligence' }),
      helpers: {
        httpRequest: jest.fn().mockImplementation((options: any) => {
          capturedOptions = options;
          return Promise.resolve({ data: { type: 'analysis', id: 'analysis-123' } });
        }),
      },
    };

    const fileBuffer = Buffer.from('test file content');
    const response = await uploadFile.call(context, fileBuffer, 'sample.exe', false, 0, { password: 'infected' });

    expect(response).toEqual({ data: { type: 'analysis', id: 'analysis-123' } });
    expect(capturedOptions.method).toBe('POST');
    expect(capturedOptions.url).toContain('/files');
    expect(capturedOptions.body).toBeInstanceOf(FormData);
    expect(capturedOptions.headers['x-apikey']).toBe('dummy-api-key');
  });
});

// ─────────────────────────────────────────────────────────────────────────────
// testGoogleThreatIntelligenceApi
// ─────────────────────────────────────────────────────────────────────────────

describe('testGoogleThreatIntelligenceApi', () => {
  let mockContext: any;

  const makeCred = (data: any): any => ({
    id: '1',
    name: 'Google Threat Intelligence API',
    type: 'googleThreatIntelligenceApi',
    data,
  });

  beforeEach(() => {
    mockContext = {
      helpers: {
        request: jest.fn(),
      },
    };
  });

  it('fails if the API Key / RS Alert token exchange fails', async () => {
    mockContext.helpers.request.mockRejectedValueOnce(new Error('Unauthorized'));

    const result = await testGoogleThreatIntelligenceApi.call(
      mockContext,
      makeCred({ apiKey: 'invalid-key' }),
    );

    expect(result.status).toBe('Error');
    expect(result.message).toContain('API Key check failed');
  });

  it('succeeds when API Key is valid and no Project ID is provided', async () => {
    mockContext.helpers.request.mockResolvedValueOnce({ access_token: 'fake-token' }); // Token exchange

    const result = await testGoogleThreatIntelligenceApi.call(
      mockContext,
      makeCred({ apiKey: 'valid-key', projectId: '' }),
    );

    expect(result.status).toBe('OK');
    expect(result.message).toBe('API Key is valid.');
  });

  it('fails early if Project ID format is invalid (e.g. trailing hyphen like gti-22cd0410-38b6-45a8-a8b4-)', async () => {
    mockContext.helpers.request.mockResolvedValueOnce({ access_token: 'fake-token' }); // Token exchange

    const result = await testGoogleThreatIntelligenceApi.call(
      mockContext,
      makeCred({ apiKey: 'valid-key', projectId: 'gti-22cd0410-38b6-45a8-a8b4-' }),
    );

    expect(result.status).toBe('Error');
    expect(result.message).toContain('format is invalid');
    expect(result.message).toContain('cannot end with a hyphen');
  });

  it('validates Project ID via the RS Alert API when Project ID format is valid', async () => {
    mockContext.helpers.request
      .mockResolvedValueOnce({ access_token: 'fake-token' }) // Token exchange
      .mockResolvedValueOnce({ alerts: [] }); // RS Alert project check

    const result = await testGoogleThreatIntelligenceApi.call(
      mockContext,
      makeCred({ apiKey: 'valid-key', projectId: 'my-gcp-project-id' }),
    );

    expect(result.status).toBe('OK');
    expect(result.message).toBe('API Key and Project ID are both valid.');
  });

  it('fails if Project ID does not exist or user lacks permission', async () => {
    mockContext.helpers.request
      .mockResolvedValueOnce({ access_token: 'fake-token' }) // Token exchange
      .mockRejectedValueOnce(new Error('Permission denied')); // RS Alert project check fails

    const result = await testGoogleThreatIntelligenceApi.call(
      mockContext,
      makeCred({ apiKey: 'valid-key', projectId: 'my-gcp-project-id' }),
    );

    expect(result.status).toBe('Error');
    expect(result.message).toContain('Project ID check failed');
  });

  it('extracts the human-readable message from a real GTI StatusCodeError instead of dumping the raw JSON body', async () => {
    const statusCodeError = Object.assign(new Error('400 - {"error":{"code":400,"message":"..."}}'), {
      statusCode: 400,
      error: {
        error: {
          code: 400,
          message: "Project 'projects/gti-22cd0410-38b6-45a8-a8b4-b' not found or deleted.",
          status: 'INVALID_ARGUMENT',
        },
      },
    });
    mockContext.helpers.request
      .mockResolvedValueOnce({ access_token: 'fake-token' }) // Token exchange
      .mockRejectedValueOnce(statusCodeError); // RS Alert project check fails

    const result = await testGoogleThreatIntelligenceApi.call(
      mockContext,
      makeCred({ apiKey: 'valid-key', projectId: 'gti-22cd0410-38b6-45a8-a8b4-b' }),
    );

    expect(result.status).toBe('Error');
    expect(result.message).toBe(
      "API Key is valid, but the Project ID check failed: Project 'projects/gti-22cd0410-38b6-45a8-a8b4-b' not found or deleted.",
    );
  });

  it('extracts the flat IDP error shape ({ error: "..." }) for a bad API key', async () => {
    const statusCodeError = Object.assign(new Error('401 - {"error":"Invalid API Key"}'), {
      statusCode: 401,
      error: { error: 'Invalid API Key' },
    });
    mockContext.helpers.request.mockRejectedValueOnce(statusCodeError);

    const result = await testGoogleThreatIntelligenceApi.call(
      mockContext,
      makeCred({ apiKey: 'not-a-real-key' }),
    );

    expect(result.status).toBe('Error');
    expect(result.message).toBe('API Key check failed: Invalid API Key');
  });
});
