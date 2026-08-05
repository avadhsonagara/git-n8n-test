import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

const properties: INodeProperties[] = [
	{
		displayName: 'Search String',
		name: 'searchString',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. collection:my_collection severity:5 or status_new:open',
		description:
			'Search keywords (e.g. collection:name, name:string, entity_type:Domain, severity:5, status_new:open)',
	},
	local.rAsmProjectId,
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
				displayName: 'Page Size',
				name: 'pageSize',
				type: 'number',
				default: 50,
				typeOptions: { minValue: 1, maxValue: 100 },
				description: 'Number of results returned per page (max 100)',
			},
			{
				displayName: 'Page Token',
				name: 'pageToken',
				type: 'string',
				typeOptions: { password: true },
				default: '',
				description: 'Page token for fetching the next page of results (use value from next_page_token)',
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

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
		pageSize?: number;
		pageToken?: string;
	};
	const extraHeaders = await utils.getAsmExtraHeaders(this, i);

	const rawSearch = (this.getNodeParameter('searchString', i) as string).trim();
	const searchString = encodeURIComponent(rawSearch);

	const allHits: IDataObject[] = [];
	let pageToken = additionalFields.pageToken?.trim() || undefined;
	let lastMeta: { total_hits?: number; total_pages?: number; next_page_token?: string } | undefined;

	while (true) {
		const qs: Record<string, string | number | boolean> = { page_size: additionalFields.pageSize || 100 };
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
		lastMeta = response.result
			? {
					total_hits: response.result.total_hits,
					total_pages: response.result.total_pages,
					next_page_token: response.result.next_page_token,
				}
			: undefined;

		if (!returnAll || !lastMeta?.next_page_token) {
			break;
		}

		pageToken = lastMeta.next_page_token;
	}

	// n8n's output view only renders `json` - a sibling `meta` key on the item is invisible in
	// the UI and unreachable via expressions, so the continuation token is nested inside `json`
	// instead, under a key that won't collide with the API's own fields.
	return allHits.map((item) => ({
		json: lastMeta ? { ...item, _pagination: lastMeta } : item,
		pairedItem: { item: i },
	}));
}
