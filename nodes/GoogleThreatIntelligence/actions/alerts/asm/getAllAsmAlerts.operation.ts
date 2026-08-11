import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

// The API's own per-request page-size ceiling - not a user-facing cap.
const ASM_PAGE_SIZE_MAX = 100;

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
	local.rAsmProjectIdListOnly,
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
	const limit = returnAll ? undefined : (this.getNodeParameter('limit', i, ASM_PAGE_SIZE_MAX) as number);
	const extraHeaders = await utils.getAsmExtraHeaders(this, i);

	const rawSearch = (this.getNodeParameter('searchString', i) as string).trim();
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
