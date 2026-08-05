import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';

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
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [
			{
				displayName: 'Status',
				name: 'status',
				type: 'multiOptions',
				default: [],
				description: 'Filter by alert status',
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
			{
				displayName: 'Page Size',
				name: 'size',
				type: 'number',
				default: 20,
				typeOptions: { minValue: 1, maxValue: 25 },
				description: 'Number of results returned per page (max 25)',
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
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
		status?: string[];
		severity?: string[];
		alertType?: string[];
		since?: string;
		until?: string;
		mscoreGte?: number;
		search?: string;
		size?: number;
	};
	const sortOptions = this.getNodeParameter('sortOptions', i, {}) as {
		sort?: string;
		order?: string;
	};

	// The /dtm/alerts endpoint has no generic "filter" param - each of these is a dedicated,
	// separately-named query parameter (confirmed against gtidocs.virustotal.com/reference/get-alerts).
	const qs: Record<string, string | number | boolean> = {
		size: additionalFields.size || 25,
	};
	if (additionalFields.search?.trim()) qs.search = additionalFields.search.trim();
	if (additionalFields.since) qs.since = additionalFields.since;
	if (additionalFields.until) qs.until = additionalFields.until;
	if (additionalFields.mscoreGte) qs.mscore_gte = additionalFields.mscoreGte;
	if (sortOptions.sort) qs.sort = sortOptions.sort;
	if (sortOptions.order) qs.order = sortOptions.order;

	// "status", "severity", and "alert_type" are all repeatable (e.g. status=new&status=escalated)
	// - the API rejects the bracket-notation array serialization n8n's default qs handling
	// produces ("status[0] is not a supported query parameter"), so build the repeated params
	// manually and append them to the endpoint path.
	const repeatedParams = [
		...(additionalFields.status ?? []).map((v) => `status=${encodeURIComponent(v)}`),
		...(additionalFields.severity ?? []).map((v) => `severity=${encodeURIComponent(v)}`),
		...(additionalFields.alertType ?? []).map((v) => `alert_type=${encodeURIComponent(v)}`),
	].join('&');
	const baseEndpoint = repeatedParams ? `/dtm/alerts?${repeatedParams}` : '/dtm/alerts';

	const allItems: IDataObject[] = [];
	let nextUrl: string | undefined;
	let lastMeta: IDataObject = {};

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
		lastMeta = { ...(body?.meta ?? {}), ...(nextLink ? { next_link: nextLink } : {}) };

		if (!returnAll || !nextLink) {
			break;
		}

		nextUrl = nextLink;
	}

	const hasMeta = Object.keys(lastMeta).length > 0;

	return allItems.map((item) => ({
		json: item,
		...(hasMeta ? { meta: lastMeta } : {}),
		pairedItem: { item: i },
	}));
}
