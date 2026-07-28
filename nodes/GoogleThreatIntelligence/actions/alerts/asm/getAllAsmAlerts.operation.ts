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
			local.rProjectIdOverride,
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
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
		pageSize?: number;
		pageToken?: string;
	};
	const extraHeaders = await utils.getAsmExtraHeaders(this, i);

	const rawSearch = (this.getNodeParameter('searchString', i) as string).trim();
	const searchString = encodeURIComponent(rawSearch);

	const qs: Record<string, string | number | boolean> = {};
	if (additionalFields.pageSize) qs.page_size = additionalFields.pageSize;
	if (additionalFields.pageToken?.trim()) qs.page_token = additionalFields.pageToken.trim();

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
	const meta = response.result
		? {
				total_hits: response.result.total_hits,
				total_pages: response.result.total_pages,
				next_page_token: response.result.next_page_token,
			}
		: undefined;

	return hits.map((item) => ({
		json: item,
		...(meta ? { meta } : {}),
		pairedItem: { item: i },
	}));
}
