import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';

// The API's own per-request page-size ceiling - not a user-facing cap.
const DTM_PAGE_SIZE_MAX = 25;

const properties: INodeProperties[] = [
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
		default: DTM_PAGE_SIZE_MAX,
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
		displayName: 'Status',
		name: 'status',
		type: 'multiOptions',
		default: ['new'],
		description: 'Filter by alert status. Defaults to New - an unfiltered fetch across every status is a much larger, slower query.',
		options: [
			{ name: 'New', value: 'new' },
			{ name: 'Read', value: 'read' },
			{ name: 'Escalated', value: 'escalated' },
			{ name: 'In Progress', value: 'in_progress' },
			{ name: 'Closed', value: 'closed' },
			{ name: 'No Action Required', value: 'no_action_required' },
			{ name: 'Duplicate', value: 'duplicate' },
			{ name: 'Not Relevant', value: 'not_relevant' },
			{ name: 'Tracked External', value: 'tracked_external' },
		],
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [
			{
				displayName: 'Severity',
				name: 'severity',
				type: 'multiOptions',
				default: [],
				description: 'Filter by alert severity',
				options: [
					{ name: 'High', value: 'high' },
					{ name: 'Medium', value: 'medium' },
					{ name: 'Low', value: 'low' },
				],
			},
			{
				displayName: 'Alert Type',
				name: 'alertType',
				type: 'multiOptions',
				default: [],
				description: 'Filter by alert type',
				options: [
					{ name: 'Compromised Credentials', value: 'Compromised Credentials' },
					{ name: 'Domain Discovery', value: 'Domain Discovery' },
					{ name: 'Forum Post', value: 'Forum Post' },
					{ name: 'Message', value: 'Message' },
					{ name: 'Paste', value: 'Paste' },
					{ name: 'Shop Listing', value: 'Shop Listing' },
					{ name: 'Tweet', value: 'Tweet' },
					{ name: 'Web Content', value: 'Web Content' },
				],
			},
			{
				displayName: 'Monitor ID',
				name: 'monitorId',
				type: 'string',
				default: '',
				placeholder: 'e.g. c4fbb52bqsiatib6i4gg or c4fbb52bqsiatib6i4gg,c4fbb52bqsiatib6i4hh',
				description: 'Filter by monitor ID(s) - comma-separated list to filter by multiple monitors',
			},
			{
				displayName: 'Tags',
				name: 'tags',
				type: 'string',
				default: '',
				placeholder: 'e.g. urgent,vip-brand',
				description: 'Filter by alert tag(s) - comma-separated list to filter by multiple tags',
			},
			{
				displayName: 'Since',
				name: 'since',
				type: 'dateTime',
				default: '',
				description: 'Only return alerts created at or after this date/time',
			},
			{
				displayName: 'Until',
				name: 'until',
				type: 'dateTime',
				default: '',
				description: 'Only return alerts created at or before this date/time',
			},
			{
				displayName: 'Min Maliciousness Score',
				name: 'mscoreGte',
				type: 'number',
				default: 0,
				typeOptions: { minValue: 0, maxValue: 100 },
				description: 'Only return alerts with a maliciousness score greater than or equal to this value (0-100)',
			},
			{
				displayName: 'Search',
				name: 'search',
				type: 'string',
				default: '',
				placeholder: 'e.g. alert_type:"Compromised Credentials" AND severity:high',
				description: 'Lucene query string with AND/OR operators',
			},
		],
	},
	{
		displayName: 'Sort',
		name: 'sortOptions',
		type: 'collection',
		placeholder: 'Add Sort Option',
		default: {},
		options: [
			{
				displayName: 'Sort By',
				name: 'sort',
				type: 'options',
				default: 'created_at',
				description: 'Field to sort results by',
				options: [
					{ name: 'ID', value: 'id' },
					{ name: 'Created At', value: 'created_at' },
					{ name: 'Updated At', value: 'updated_at' },
					{ name: 'Monitor ID', value: 'monitor_id' },
				],
			},
			{
				displayName: 'Sort Order',
				name: 'order',
				type: 'options',
				default: 'desc',
				options: [
					{ name: 'Ascending', value: 'asc' },
					{ name: 'Descending', value: 'desc' },
				],
			},
		],
	},
];

const displayOptions = {
	show: {
		resource: ['dtm'],
		operation: ['getAllDtmAlerts'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;
	const status = this.getNodeParameter('status', i, ['new']) as string[];
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
		severity?: string[];
		alertType?: string[];
		monitorId?: string;
		tags?: string;
		since?: string;
		until?: string;
		mscoreGte?: number;
		search?: string;
	};
	const sortOptions = this.getNodeParameter('sortOptions', i, {}) as {
		sort?: string;
		order?: string;
	};
	const limit = returnAll ? undefined : (this.getNodeParameter('limit', i, DTM_PAGE_SIZE_MAX) as number);
	// Only the FIRST request's size is under our control - continuation pages are fetched by
	// following the server's own Link header URL verbatim (see below), which bakes in whatever
	// page size the server used for it. So this can only ever shrink the first page, not the
	// (unknown to us) last one - a deliberate, documented exception to the general "trim the
	// final call" pattern used by the other resources' Limit implementations.
	const size = limit === undefined ? DTM_PAGE_SIZE_MAX : Math.min(DTM_PAGE_SIZE_MAX, limit);

	// The /dtm/alerts endpoint has no generic "filter" param - each of these is a dedicated,
	// separately-named query parameter (confirmed against gtidocs.virustotal.com/reference/get-alerts).
	const qs: Record<string, string | number | boolean> = { size };
	if (additionalFields.search?.trim()) qs.search = additionalFields.search.trim();
	if (additionalFields.since) qs.since = utils.toRfc3339(additionalFields.since);
	if (additionalFields.until) qs.until = utils.toRfc3339(additionalFields.until);
	if (additionalFields.mscoreGte) qs.mscore_gte = additionalFields.mscoreGte;
	if (sortOptions.sort) qs.sort = sortOptions.sort;
	if (sortOptions.order) qs.order = sortOptions.order;

	// "status", "severity", "alert_type", "monitor_id", and "tags" are all repeatable (e.g.
	// status=new&status=escalated) - the API rejects the bracket-notation array serialization
	// n8n's default qs handling produces ("status[0] is not a supported query parameter"), so
	// build the repeated params manually and append them to the endpoint path.
	const monitorIds = additionalFields.monitorId?.split(',').map((v) => v.trim()).filter(Boolean) ?? [];
	const tags = additionalFields.tags?.split(',').map((v) => v.trim()).filter(Boolean) ?? [];
	const repeatedParams = [
		...status.map((v) => `status=${encodeURIComponent(v)}`),
		...(additionalFields.severity ?? []).map((v) => `severity=${encodeURIComponent(v)}`),
		...(additionalFields.alertType ?? []).map((v) => `alert_type=${encodeURIComponent(v)}`),
		...monitorIds.map((v) => `monitor_id=${encodeURIComponent(v)}`),
		...tags.map((v) => `tags=${encodeURIComponent(v)}`),
	].join('&');
	const baseEndpoint = repeatedParams ? `/dtm/alerts?${repeatedParams}` : '/dtm/alerts';

	const allItems: IDataObject[] = [];
	let nextUrl: string | undefined;

	while (true) {
		const response = (await apiRequest.call(
			this,
			nextUrl
				? { method: 'GET', endpoint: '', fullUrl: nextUrl, returnFullResponse: true }
				: { method: 'GET', endpoint: baseEndpoint, qs, returnFullResponse: true },
			Resource.DTM,
		)) as { body: any; headers: Record<string, any> };

		const body = response.body ?? response;
		const responseHeaders = response.headers ?? {};

		// The docs explicitly say to follow the Link header's next-page URI verbatim rather than
		// reconstructing a cursor/page param by hand - it may bake in more than just pagination.
		const linkHeader = (responseHeaders['link'] || responseHeaders['Link'] || '') as string;
		const match = linkHeader.match(/<([^>]+)>;\s*rel="next"/i);
		const nextLink = match?.[1];

		const items = (body?.alerts ?? body?.data ?? body?.dtmAlerts ?? (Array.isArray(body) ? body : [])) as IDataObject[];
		allItems.push(...(simplify ? items.map((it) => utils.simplifyDtmAlert(it)) : items));

		if (!nextLink || (limit !== undefined && allItems.length >= limit)) {
			break;
		}

		nextUrl = nextLink;
	}

	const finalItems = limit !== undefined ? allItems.slice(0, limit) : allItems;

	if (limit !== undefined && finalItems.length < limit) {
		this.addExecutionHints({
			message: `Returned ${finalItems.length} item(s) - fewer than the requested limit of ${limit}, because no more matching results were available.`,
			type: 'info',
			location: 'outputPane',
		});
	}

	return finalItems.map((item) => ({
		json: item,
		pairedItem: { item: i },
	}));
}
