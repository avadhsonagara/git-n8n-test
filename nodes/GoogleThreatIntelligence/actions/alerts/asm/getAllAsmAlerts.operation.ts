import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

// The API's own per-request page-size ceiling - not a user-facing cap.
const ASM_PAGE_SIZE_MAX = 100;

// Valid status_detailed enum values per OpenAPI specification
const STATUS_DETAILED_OPTIONS = [
	{ name: 'Open (Triaged)', value: 'open_triaged' },
	{ name: 'Open (In Progress)', value: 'open_in_progress' },
	{ name: 'Closed (Mitigated)', value: 'closed_mitigated' },
	{ name: 'Closed (Resolved)', value: 'closed_resolved' },
	{ name: 'Closed (Duplicate)', value: 'closed_duplicate' },
	{ name: 'Closed (Out of Scope)', value: 'closed_out_of_scope' },
	{ name: 'Closed (Benign)', value: 'closed_benign' },
	{ name: 'Closed (Risk Accepted)', value: 'closed_risk_accepted' },
	{ name: 'Closed (False Positive)', value: 'closed_false_positive' },
	{ name: 'Closed (No Reproduce)', value: 'closed_no_reproduce' },
	{ name: 'Closed (Tracked Externally)', value: 'closed_tracked_externally' },
];

// Valid entity_type enum values per OpenAPI specification
const ENTITY_TYPE_OPTIONS = [
	{ name: '- Any -', value: '' },
	{ name: 'API Endpoint', value: 'ApiEndpoint' },
	{ name: 'App Endpoint', value: 'AppEndpoint' },
	{ name: 'Autonomous System', value: 'AutonomousSystem' },
	{ name: 'AWS EC2 Instance', value: 'AwsEC2Instance' },
	{ name: 'AWS RDS DB Instance', value: 'AwsRdsDbInstance' },
	{ name: 'AWS S3 Bucket', value: 'AwsS3Bucket' },
	{ name: 'Azure Storage Account', value: 'AzureStorageAccount' },
	{ name: 'Azure Virtual Machine', value: 'AzureVirtualMachine' },
	{ name: 'DNS Record', value: 'DnsRecord' },
	{ name: 'Domain', value: 'Domain' },
	{ name: 'Email Address', value: 'EmailAddress' },
	{ name: 'GCP API Gateway', value: 'GcpApiGateway' },
	{ name: 'GCP App Engine Application', value: 'GcpAppEngineApplication' },
	{ name: 'GCP Cloud Function', value: 'GcpCloudFunction' },
	{ name: 'GCP Cloud SQL Instance', value: 'GcpCloudSQLInstance' },
	{ name: 'GCP Compute Engine Instance', value: 'GcpComputeEngineInstance' },
	{ name: 'GCP Storage Bucket', value: 'GcpStorageBucket' },
	{ name: 'GitHub Account', value: 'GithubAccount' },
	{ name: 'GitHub Repository', value: 'GithubRepository' },
	{ name: 'IP Address', value: 'IpAddress' },
	{ name: 'Nameserver', value: 'Nameserver' },
	{ name: 'NetBlock', value: 'NetBlock' },
	{ name: 'Network Service', value: 'NetworkService' },
	{ name: 'SSL Certificate', value: 'SslCertificate' },
	{ name: 'Unique Keyword', value: 'UniqueKeyword' },
	{ name: 'Unique Token', value: 'UniqueToken' },
	{ name: 'URI', value: 'Uri' },
];

const properties: INodeProperties[] = [
	local.rAsmProjectIdListOnly,
	{
		displayName: 'Status (Open/Closed)',
		name: 'statusNew',
		type: 'options',
		default: 'Open',
		description:
			'Coarse open/closed status. Defaults to Open - combined with the Last Seen After default above, this keeps Return All bounded to a small, fast slice instead of the tenant\'s entire alert history.',
		options: [
			{ name: 'Open', value: 'Open' },
			{ name: 'Closed', value: 'Closed' },
		],
	},
	{
		displayName: 'Return All',
		name: 'returnAll',
		type: 'boolean',
		default: false,
		description: 'Whether to auto-paginate through every page and return all results, instead of just one page',
	},
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: false,
		description: 'Whether to return a simplified version of the response instead of the raw data',
	},
	{
		displayName: 'Limit',
		name: 'limit',
		type: 'number',
		default: ASM_PAGE_SIZE_MAX,
		typeOptions: { minValue: 1 },
		description:
			'Max number of alerts to return in total. Automatically fetches multiple pages behind the scenes if needed - a higher value means more sequential API calls, which take longer and are more likely to hit rate limiting. Ignored when Return All is on.',
		displayOptions: {
			show: {
				returnAll: [false],
			},
		},
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [
			{ displayName: 'Collection', name: 'collection', type: 'string', default: '', description: 'Filter by a designated ASM collection name (e.g. collection:name_123k221)' },
			{ displayName: 'Name', name: 'name', type: 'string', default: '', description: 'Filter by exact or partial issue name' },
			{ displayName: 'Issue UID', name: 'uid', type: 'string', default: '', description: 'Filter by exact issue UID' },
			{ displayName: 'Tag', name: 'tag', type: 'string', default: '', description: 'Filter by tag name' },
			{
				displayName: 'Last Seen After',
				name: 'lastSeenAfter',
				type: 'string',
				default: '',
				placeholder: 'YYYY-MM-DD',
				description:
					'Only return alerts last seen on or after this date/value (e.g. YYYY-MM-DD, last_scan_count_1, last_refresh, configured_scan_count). Defaults to 90 days ago when left blank (and Last Seen Before is also blank).',
			},
			{
				displayName: 'Last Seen Before',
				name: 'lastSeenBefore',
				type: 'string',
				default: '',
				placeholder: 'YYYY-MM-DD',
				description: 'Only return alerts last seen on or before this date/value (e.g. YYYY-MM-DD, last_scan_count_1, last_refresh, configured_scan_count). Leaving this blank suppresses the Last Seen After default above, so both stay unbounded together.',
			},
			{
				displayName: 'First Seen After',
				name: 'firstSeenAfter',
				type: 'string',
				default: '',
				placeholder: 'YYYY-MM-DD',
				description: 'Filter by first seen date/value (e.g. YYYY-MM-DD, last_scan_count_1, last_refresh, configured_scan_count)',
			},
			{ displayName: 'Entity UID', name: 'entityUid', type: 'string', default: '', description: 'Filter by exact entity UID' },
			{
				displayName: 'Entity Type',
				name: 'entityType',
				type: 'options',
				default: '',
				options: ENTITY_TYPE_OPTIONS,
				description: 'Filter by monitored entity type',
			},
			{ displayName: 'Entity Name', name: 'entityName', type: 'string', default: '', description: 'Filter by entity name/hostname/URI' },
			{
				displayName: 'Scoped',
				name: 'scoped',
				type: 'options',
				default: 'true',
				options: [
					{ name: 'True', value: 'true' },
					{ name: 'False', value: 'false' },
				],
				description: 'Whether the entity is in scope',
			},
			{
				displayName: 'Severity',
				name: 'severity',
				type: 'number',
				default: 0,
				typeOptions: { minValue: 1, maxValue: 5 },
				description: 'Exact severity level to match (1=Critical ... 5=Informational). Leave at 0 for no filter.',
			},
			{
				displayName: 'Severity Greater or Equal',
				name: 'severityGte',
				type: 'number',
				default: 0,
				typeOptions: { minValue: 1, maxValue: 5 },
				description: 'Filter by severity greater than or equal to this value (1-5)',
			},
			{
				displayName: 'Severity Less or Equal',
				name: 'severityLte',
				type: 'number',
				default: 0,
				typeOptions: { minValue: 1, maxValue: 5 },
				description: 'Filter by severity less than or equal to this value (1-5)',
			},
			{
				displayName: 'Status (Detailed)',
				name: 'statusDetailed',
				type: 'multiOptions',
				default: [],
				description: 'Detailed issue status - separate from Status (Open/Closed) above',
				options: STATUS_DETAILED_OPTIONS,
			},
		],
	},
];

const displayOptions = {
	show: {
		resource: ['asm'],
		operation: ['getAllAsmAlerts'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

interface AsmSearchAdditionalFields {
	collection?: string;
	name?: string;
	uid?: string;
	tag?: string;
	lastSeenAfter?: string;
	lastSeenBefore?: string;
	firstSeenAfter?: string;
	entityUid?: string;
	entityType?: string;
	entityName?: string;
	scoped?: string;
	severity?: number;
	severityGte?: number;
	severityLte?: number;
	statusDetailed?: string[];
}

interface AsmSearchTopLevelFields {
	statusNew: string;
}

// Computed fresh on every call (not a hardcoded date) so this never goes stale.
function defaultLastSeenAfter(): string {
	const date = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
	return date.toISOString().slice(0, 10);
}

// Builds the ASM search-syntax string per OpenAPI spec (e.g. "collection:x severity:5 status_new:open")
function buildAsmSearchString(fields: AsmSearchAdditionalFields, topLevel: AsmSearchTopLevelFields): string {
	const terms: string[] = [];
	if (fields.collection?.trim()) terms.push(`collection:${fields.collection.trim()}`);
	if (fields.name?.trim()) terms.push(`name:${fields.name.trim()}`);
	if (fields.uid?.trim()) terms.push(`uid:${fields.uid.trim()}`);
	if (fields.tag?.trim()) terms.push(`tag:${fields.tag.trim()}`);
	if (fields.lastSeenAfter?.trim()) {
		terms.push(`last_seen_after:${fields.lastSeenAfter.trim()}`);
	} else if (!fields.lastSeenBefore?.trim()) {
		terms.push(`last_seen_after:${defaultLastSeenAfter()}`);
	}
	if (fields.lastSeenBefore?.trim()) terms.push(`last_seen_before:${fields.lastSeenBefore.trim()}`);
	if (fields.firstSeenAfter?.trim()) terms.push(`first_seen_after:${fields.firstSeenAfter.trim()}`);
	if (fields.entityUid?.trim()) terms.push(`entity_uid:${fields.entityUid.trim()}`);
	if (fields.entityType?.trim()) terms.push(`entity_type:${fields.entityType.trim()}`);
	if (fields.entityName?.trim()) terms.push(`entity_name:${fields.entityName.trim()}`);
	if (fields.scoped && fields.scoped !== 'Both' && fields.scoped.trim()) {
		terms.push(`scoped:${fields.scoped.trim().toLowerCase()}`);
	}
	if (fields.severity) terms.push(`severity:${fields.severity}`);
	if (fields.severityGte) terms.push(`severity_gte:${fields.severityGte}`);
	if (fields.severityLte) terms.push(`severity_lte:${fields.severityLte}`);
	if (fields.statusDetailed?.length) {
		terms.push(
			fields.statusDetailed.length === 1
				? `status_detailed:${fields.statusDetailed[0]}`
				: `(${fields.statusDetailed.map((s) => `status_detailed:${s}`).join(' OR ')})`,
		);
	}
	if (topLevel.statusNew && topLevel.statusNew.trim()) {
		terms.push(`status_new:${topLevel.statusNew.trim().toLowerCase()}`);
	}
	return terms.join(' ');
}

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;
	const limit = returnAll ? undefined : (this.getNodeParameter('limit', i, ASM_PAGE_SIZE_MAX) as number);
	const extraHeaders = await utils.getAsmExtraHeaders(this, i);

	const topLevel: AsmSearchTopLevelFields = {
		statusNew: this.getNodeParameter('statusNew', i, 'Open') as string,
	};
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as AsmSearchAdditionalFields;
	const rawSearch = buildAsmSearchString(additionalFields, topLevel);
	const searchString = encodeURIComponent(rawSearch);

	const allHits: IDataObject[] = [];
	let pageToken: string | undefined;

	while (true) {
		const pageSize =
			limit === undefined ? ASM_PAGE_SIZE_MAX : Math.min(ASM_PAGE_SIZE_MAX, limit - allHits.length);
		const qs: Record<string, string | number | boolean> = { page_size: pageSize };
		if (pageToken) qs.page_token = pageToken;

		const response = (await apiRequest.call(
			this,
			{
				method: 'GET',
				endpoint: `/asm/search/issues/${searchString}`,
				qs,
				headers: extraHeaders,
			},
			Resource.ASM,
		)) as {
			result?: { hits?: unknown[]; total_hits?: number; total_pages?: number; next_page_token?: string };
			hits?: unknown[];
			data?: unknown[];
		};

		const hits = (response.result?.hits ?? response.hits ?? response.data ?? []) as IDataObject[];
		allHits.push(...(simplify ? hits.map((h) => utils.simplifyAsmAlert(h)) : hits));
		const nextPageToken = response.result?.next_page_token;

		if (!nextPageToken || (limit !== undefined && allHits.length >= limit)) {
			break;
		}

		pageToken = nextPageToken;
	}

	const finalHits = limit !== undefined ? allHits.slice(0, limit) : allHits;

	if (limit !== undefined && finalHits.length < limit) {
		this.addExecutionHints({
			message: `Returned ${finalHits.length} item(s) - fewer than the requested limit of ${limit}, because no more matching results were available.`,
			type: 'info',
			location: 'outputPane',
		});
	}

	return finalHits.map((item) => ({
		json: item,
		pairedItem: { item: i },
	}));
}
