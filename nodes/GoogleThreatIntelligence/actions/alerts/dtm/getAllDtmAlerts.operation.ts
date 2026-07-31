import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { Resource } from '../../../interfaces';

const properties: INodeProperties[] = [
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [
			{
				displayName: 'Filter',
				name: 'filter',
				type: 'string',
				default: '',
				placeholder: 'e.g. status:new or alert_type:"Compromised Credentials"',
				description: 'Filter expression for DTM alerts list',
			},
			{
				displayName: 'Page Size',
				name: 'size',
				type: 'number',
				default: 20,
				typeOptions: { minValue: 1, maxValue: 25 },
				description: 'Number of results returned per page (max 25)',
			},
			{
				displayName: 'Cursor / Page Token',
				name: 'cursor',
				type: 'string',
				default: '',
				description: 'Continuation cursor or page token for fetching subsequent pages',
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
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
		filter?: string;
		size?: number;
		cursor?: string;
	};

	// The /dtm/alerts endpoint does not accept "limit" - page size is controlled via "size"
	// (max 25), alongside filter/cursor for HTTP Link-header-style cursor pagination.
	const qs: Record<string, string | number | boolean> = {};
	if (additionalFields.filter?.trim()) qs.filter = additionalFields.filter.trim();
	if (additionalFields.size) qs.size = additionalFields.size;
	if (additionalFields.cursor?.trim()) qs.cursor = additionalFields.cursor.trim();

	const response = (await apiRequest.call(
		this,
		{ method: 'GET', endpoint: '/dtm/alerts', qs, returnFullResponse: true },
		Resource.DTM,
	)) as { body: any; headers: Record<string, any> };

	const body = response.body ?? response;
	const responseHeaders = response.headers ?? {};

	// Extract next link / page token from HTTP Link header if present
	const linkHeader = (responseHeaders['link'] || responseHeaders['Link'] || '') as string;
	let nextLink: string | undefined;
	let nextCursor: string | undefined;

	if (linkHeader) {
		const match = linkHeader.match(/<([^>]+)>;\s*rel="next"/i);
		if (match) {
			nextLink = match[1];
			try {
				const parsedUrl = new URL(nextLink);
				nextCursor =
					parsedUrl.searchParams.get('cursor') || parsedUrl.searchParams.get('page_token') || undefined;
			} catch {
				// relative URL or token
			}
		}
	}

	const items: IDataObject[] = body?.alerts ?? body?.data ?? body?.dtmAlerts ?? (Array.isArray(body) ? body : []);
	const meta = {
		...(body?.meta ?? {}),
		...(nextLink ? { next_link: nextLink } : {}),
		...(nextCursor ? { next_page_token: nextCursor, cursor: nextCursor } : {}),
	};
	const hasMeta = Object.keys(meta).length > 0;

	return items.map((item) => ({
		json: item,
		...(hasMeta ? { meta } : {}),
		pairedItem: { item: i },
	}));
}
