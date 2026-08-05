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
		displayName: 'Page Size',
		name: 'pageSize',
		type: 'number',
		default: 100,
		typeOptions: { minValue: 1, maxValue: 100 },
		description:
			'Number of results returned per page (max 100). Ignored when Return All is on - the max page size is used automatically.',
		displayOptions: {
			show: {
				returnAll: [false],
			},
		},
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
	const pageSize = returnAll ? 100 : (this.getNodeParameter('pageSize', i, 100) as number);
	const extraHeaders = await utils.getAsmExtraHeaders(this, i);

	const rawSearch = (this.getNodeParameter('searchString', i) as string).trim();
	const searchString = encodeURIComponent(rawSearch);

	const allHits: IDataObject[] = [];
	let pageToken: string | undefined;

	while (true) {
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

		if (!returnAll || !nextPageToken) {
			break;
		}

		pageToken = nextPageToken;
	}

	return allHits.map((item) => ({
		json: item,
		pairedItem: { item: i },
	}));
}
