// ─────────────────────────────────────────────────────────────────────────────
// Enums
// ─────────────────────────────────────────────────────────────────────────────

export enum Resource {
  IocEnrichment = 'iocEnrichment',
  PublicScanning = 'publicScanning',
  PrivateScanning = 'privateScanning',
  Vulnerability = 'vulnerability',
  FeedIngestion = 'feedIngestion',
  ASM = 'asm',
  DTM = 'dtm',
  RsAlert = 'rsAlert',
}

export enum IocEnrichmentOperation {
  GetIpReport = 'getIpReport',
  GetDomainReport = 'getDomainReport',
  GetUrlReport = 'getUrlReport',
  GetFileReport = 'getFileReport',
}

export enum PublicScanningOperation {
  ScanFile = 'scanFile',
  ScanUrl = 'scanUrl',
  GetAnalysis = 'getAnalysis',
}

export enum PrivateScanningOperation {
  ScanPrivateFile = 'scanPrivateFile',
  ScanPrivateUrl = 'scanPrivateUrl',
  GetPrivateAnalysis = 'getPrivateAnalysis',
  GetPrivateFileReport = 'getPrivateFileReport',
  GetPrivateUrlReport = 'getPrivateUrlReport',
}

export enum VulnerabilityOperation {
  GetVulnerability = 'getVulnerability',
  ListVulnerabilities = 'listVulnerabilities',
}

export enum FeedIngestionOperation {
  GetIocStream = 'getIocStream',
  GetLatestThreatList = 'getLatestThreatList',
  GetHourlyThreatList = 'getHourlyThreatList',
}

export enum AsmOperation {
  GetAllAsmAlerts = 'getAllAsmAlerts',
  GetAsmAlert = 'getAsmAlert',
  UpdateAsmAlertStatus = 'updateAsmAlertStatus',
}

export enum DtmOperation {
  GetAllDtmAlerts = 'getAllDtmAlerts',
  GetDtmAlert = 'getDtmAlert',
  UpdateDtmAlertStatus = 'updateDtmAlertStatus',
}

export enum RsAlertOperation {
  GetAllRsAlerts = 'getAllRsAlerts',
  GetRsAlert = 'getRsAlert',
  GetRsAlertDocument = 'getRsAlertDocument',
  ListRsAlertFindings = 'listRsAlertFindings',
  GetRsAlertFinding = 'getRsAlertFinding',
  UpdateRsAlertStatus = 'updateRsAlertStatus',
}

// ─────────────────────────────────────────────────────────────────────────────
// Base URL configuration
// ─────────────────────────────────────────────────────────────────────────────

export const VT_BASE_URL = 'https://www.virustotal.com/api/v3';
export const GTI_BASE_URL = 'https://threatintelligence.googleapis.com/v1beta';

// Resources that use the GTI base URL (Google Cloud Platform APIs)
export const GTI_RESOURCES: Resource[] = [
  Resource.RsAlert,
];

// ─────────────────────────────────────────────────────────────────────────────
// Response & Upload options interfaces
// ─────────────────────────────────────────────────────────────────────────────

export interface IPrivateScanUploadOptions {
  password?: string;
  commandLine?: string;
  disableSandbox?: boolean;
  enableInternet?: boolean;
  interceptTls?: boolean;
  retentionPeriodDays?: number;
  storageRegion?: string;
  interactionSandbox?: string;
  interactionTimeout?: number;
  locale?: string;
}

export interface IGtiApiError {
  error: {
    code: string;
    message: string;
    status?: string;
  };
}

export interface IGtiMeta {
  cursor?: string;
  count?: number;
  total?: number;
}

export interface IGtiResponse<T = unknown> {
  data: T;
  meta?: IGtiMeta;
  links?: {
    self?: string;
    next?: string;
  };
  error?: IGtiApiError['error'];
}

export interface IGtiAttributes {
  [key: string]: unknown;
}

export interface IGtiObject {
  id: string;
  type: string;
  attributes: IGtiAttributes;
  relationships?: unknown;
  links?: Record<string, string>;
}

export interface IAnalysisResult {
  id: string;
  type: string;
  attributes: {
    status: 'queued' | 'in-progress' | 'completed';
    stats?: Record<string, number>;
    results?: unknown;
    date?: number;
  };
  meta?: {
    file_info?: {
      sha256?: string;
      md5?: string;
      sha1?: string;
      size?: number;
      [key: string]: unknown;
    };
    url_info?: {
      url?: string;
      id?: string;
      [key: string]: unknown;
    };
    [key: string]: unknown;
  };
}

export interface IScanOptions {
  waitForCompletion: boolean;
  pollInterval: number;
  timeout: number;
}

export interface IPaginationOptions {
  limit?: number;
  cursor?: string;
  returnAll?: boolean;
}

export interface IRequestOptions {
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE' | 'PUT';
  endpoint: string;
  body?: unknown;
  qs?: Record<string, string | number | boolean | string[]>;
  headers?: Record<string, string>;
  useGtiBase?: boolean;
  isFormData?: boolean;
  /** Sends `body` as application/x-www-form-urlencoded instead of JSON (required by legacy VT v3 endpoints like POST /urls). */
  formUrlEncoded?: boolean;
  projectId?: string;
  returnFullResponse?: boolean;
  /** When set, used verbatim as the request URL instead of `${baseUrl}${endpoint}` - `qs` is ignored. For following a Link-header-style "next page" URI that already has all query params baked in. */
  fullUrl?: string;
}
