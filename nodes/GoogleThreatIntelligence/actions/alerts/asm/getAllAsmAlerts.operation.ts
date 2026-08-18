import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

// The API's own per-request page-size ceiling - not a user-facing cap.
const ASM_PAGE_SIZE_MAX = 100;

// Same 12 status enums as Update ASM Alert Status - the `status` search field filters on the
// same detailed state, while `status_new` (below) is the coarser open/closed split.
const STATUS_OPTIONS = [
	{ name: 'Closed', value: 'closed' },
	{ name: 'Closed (Benign)', value: 'closed_benign' },
	{ name: 'Closed (Duplicate)', value: 'closed_duplicate' },
	{ name: 'Closed (False Positive)', value: 'closed_false_positive' },
	{ name: 'Closed (No Reproduce)', value: 'closed_no_repro' },
	{ name: 'Closed (Out of Scope)', value: 'closed_out_of_scope' },
	{ name: 'Closed (Resolved)', value: 'closed_resolved' },
	{ name: 'Closed (Risk Accepted)', value: 'closed_risk_accepted' },
	{ name: 'Closed (Tracked Externally)', value: 'closed_tracked_externally' },
	{ name: 'Open (In Progress)', value: 'open_in_progress' },
	{ name: 'Open (New)', value: 'open_new' },
	{ name: 'Open (Triaged)', value: 'open_triaged' },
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
		// Per gtidocs.virustotal.com/docs/asm-search-syntax - fields scoped to what's relevant
		// for Issue search specifically (the entity/technology-only fields like http_*,
		// port_tcp/udp, cpe, product, vendor are excluded since they don't apply to this
		// endpoint).
		options: [
			{ displayName: 'Collection', name: 'collection', type: 'string', default: '', description: 'Filter by a designated ASM collection name' },
			{
				displayName: 'Confidence',
				name: 'confidence',
				type: 'options',
				default: '',
				options: [
					{ name: 'Confirmed', value: 'Confirmed' },
					{ name: 'Potential', value: 'Potential' },
				],
				description: 'Issue confidence level',
			},
			{ displayName: 'Entity Type', name: 'entityType', type: 'string', default: '', placeholder: 'e.g. Domain' },
			{ displayName: 'Entity Name', name: 'entityName', type: 'string', default: '' },
			{
				displayName: 'First Seen After',
				name: 'firstSeenAfter',
				type: 'string',
				default: '',
				placeholder: 'YYYY-MM-DD',
			},
			{
				displayName: 'Last Seen After',
				name: 'lastSeenAfter',
				type: 'string',
				default: '',
				placeholder: 'YYYY-MM-DD',
				description:
					'Only return alerts last seen on or after this date. Defaults to 90 days ago when left blank (and Last Seen Before is also blank) - an unfiltered fetch across an ASM tenant\'s entire alert history is a much larger, slower query, especially with Return All.',
			},
			{
				displayName: 'Last Seen Before',
				name: 'lastSeenBefore',
				type: 'string',
				default: '',
				placeholder: 'YYYY-MM-DD',
				description: 'Only return alerts last seen on or before this date. Leaving this blank suppresses the Last Seen After default above, so both stay unbounded together.',
			},
			{
				displayName: 'Scoped',
				name: 'scoped',
				type: 'options',
				default: 'true',
				options: [
					{ name: 'True', value: 'true' },
					{ name: 'False', value: 'false' },
				],
			},
			{
				displayName: 'Severity',
				name: 'severity',
				type: 'number',
				default: 0,
				typeOptions: { minValue: 1, maxValue: 5 },
				description: 'Exact severity level to match (1=Critical ... 5=Informational, per docs). Leave at 0 for no filter.',
			},
			{
				displayName: 'Severity Greater Than',
				name: 'severityGt',
				type: 'number',
				default: 0,
				typeOptions: { minValue: 1, maxValue: 5 },
			},
			{
				displayName: 'Severity Less Than',
				name: 'severityLt',
				type: 'number',
				default: 0,
				typeOptions: { minValue: 1, maxValue: 5 },
			},
			{
				displayName: 'Status',
				name: 'status',
				type: 'multiOptions',
				default: [],
				description: 'Detailed issue status - separate from Status (Open/Closed) above',
				options: STATUS_OPTIONS,
			},
			{ displayName: 'Name', name: 'name', type: 'string', default: '' },
			{ displayName: 'Tag', name: 'tag', type: 'string', default: '' },
			{
				displayName: 'Hidden',
				name: 'hidden',
				type: 'options',
				default: 'false',
				options: [
					{ name: 'True', value: 'true' },
					{ name: 'False', value: 'false' },
				],
			},
			{ displayName: 'Issue Count Greater Than', name: 'issueCountGt', type: 'number', default: 0 },
			{ displayName: 'Issue Count Less Than', name: 'issueCountLt', type: 'number', default: 0 },
			{ displayName: 'Label', name: 'label', type: 'string', default: '' },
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
	confidence?: string;
	entityType?: string;
	entityName?: string;
	firstSeenAfter?: string;
	scoped?: string;
	severity?: number;
	severityGt?: number;
	severityLt?: number;
	status?: string[];
	lastSeenAfter?: string;
	lastSeenBefore?: string;
	name?: string;
	tag?: string;
	hidden?: string;
	issueCountGt?: number;
	issueCountLt?: number;
	label?: string;
}

interface AsmSearchTopLevelFields {
	statusNew: string;
}

// Computed fresh on every call (not a hardcoded date) so this never goes stale.
function defaultLastSeenAfter(): string {
	const date = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000);
	return date.toISOString().slice(0, 10);
}

// Builds the ASM search-syntax string (e.g. "collection:x severity:5 status_new:open") from the
// discrete Additional Fields, instead of requiring the user to hand-write it. Multiple selected
// Status values are OR'd together, parenthesized so they combine as a single AND'd term with the
// rest of the fields - e.g. "(status:open_new OR status:open_triaged) severity_gt:2".
function buildAsmSearchString(fields: AsmSearchAdditionalFields, topLevel: AsmSearchTopLevelFields): string {
	const terms: string[] = [];
	if (fields.collection?.trim()) terms.push(`collection:${fields.collection.trim()}`);
	if (fields.confidence?.trim()) terms.push(`confidence:${fields.confidence.trim().toLowerCase()}`);
	if (fields.entityType?.trim()) terms.push(`entity_type:${fields.entityType.trim()}`);
	if (fields.entityName?.trim()) terms.push(`entity_name:${fields.entityName.trim()}`);
	if (fields.firstSeenAfter?.trim()) terms.push(`first_seen_after:${fields.firstSeenAfter.trim()}`);
	if (fields.lastSeenAfter?.trim()) {
		terms.push(`last_seen_after:${fields.lastSeenAfter.trim()}`);
	} else if (!fields.lastSeenBefore?.trim()) {
		terms.push(`last_seen_after:${defaultLastSeenAfter()}`);
	}
	if (fields.lastSeenBefore?.trim()) terms.push(`last_seen_before:${fields.lastSeenBefore.trim()}`);
	if (fields.scoped && fields.scoped !== 'Both' && fields.scoped.trim()) {
		terms.push(`scoped:${fields.scoped.trim().toLowerCase()}`);
	}
	if (fields.severity) terms.push(`severity:${fields.severity}`);
	if (fields.severityGt) terms.push(`severity_gt:${fields.severityGt}`);
	if (fields.severityLt) terms.push(`severity_lt:${fields.severityLt}`);
	if (fields.status?.length) {
		terms.push(
			fields.status.length === 1
				? `status:${fields.status[0]}`
				: `(${fields.status.map((s) => `status:${s}`).join(' OR ')})`,
		);
	}
	if (topLevel.statusNew && topLevel.statusNew.trim()) {
		terms.push(`status_new:${topLevel.statusNew.trim().toLowerCase()}`);
	}
	if (fields.name?.trim()) terms.push(`name:${fields.name.trim()}`);
	if (fields.tag?.trim()) terms.push(`tag:${fields.tag.trim()}`);
	if (fields.hidden && fields.hidden !== 'Both' && fields.hidden.trim()) {
		terms.push(`hidden:${fields.hidden.trim().toLowerCase()}`);
	}
	if (fields.issueCountGt) terms.push(`issue_count_gt:${fields.issueCountGt}`);
	if (fields.issueCountLt) terms.push(`issue_count_lt:${fields.issueCountLt}`);
	if (fields.label?.trim()) terms.push(`label:${fields.label.trim()}`);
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
