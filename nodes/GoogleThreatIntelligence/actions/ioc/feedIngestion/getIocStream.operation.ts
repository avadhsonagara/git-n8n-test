import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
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
		displayName: 'Limit',
		name: 'resultsLimit',
		type: 'number',
		default: 10,
		typeOptions: { minValue: 1, maxValue: 40 },
		description: 'Max number of results to return (max 40)',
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
			{
				displayName: 'Descriptors Only',
				name: 'descriptorsOnly',
				type: 'boolean',
				default: false,
				description: 'Whether the response returns only object descriptors instead of whole VT objects',
			},
			{
				displayName: 'Filter',
				name: 'filter',
				type: 'string',
				default: '',
				placeholder: 'e.g. entity_type:file origin:hunting date:2025-11-07T11:00:00-',
				description:
					'Filter expression for the IOC stream (e.g. entity_type:file, origin:hunting, source_type:saved_search)',
			},
			{
				displayName: 'Order',
				name: 'order',
				type: 'options',
				default: 'date-',
				description: 'Sort order for IoC stream notifications',
				options: [
					{ name: 'Most Recent First (Date-)', value: 'date-' },
					{ name: 'Oldest First (Date+)', value: 'date+' },
				],
			},
			{
				displayName: 'Cursor',
				name: 'cursor',
				type: 'string',
				default: '',
				description: 'Continue polling from this cursor value',
			},
		],
	},
];

const displayOptions = {
	show: {
		resource: ['feedIngestion'],
		operation: ['getIocStream'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
	const limit = this.getNodeParameter('resultsLimit', i, 40) as number;
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
		descriptorsOnly?: boolean;
		filter?: string;
		order?: string;
		cursor?: string;
	};

	const qs: IDataObject = {};
	if (additionalFields.filter?.trim()) qs.filter = additionalFields.filter.trim();
	if (additionalFields.order?.trim()) qs.order = additionalFields.order.trim();
	if (additionalFields.descriptorsOnly) qs.descriptors_only = true;

	const allItems: IDataObject[] = [];
	let cursor = additionalFields.cursor?.trim() || undefined;
	let lastMeta: IDataObject = {};

	while (true) {
		const response = (await apiRequest.call(
			this,
			{
				method: 'GET',
				endpoint: '/ioc_stream',
				qs: {
					...qs,
					limit: Math.min(limit, 40),
					...(cursor ? { cursor } : {}),
				},
			},
			Resource.FeedIngestion,
		)) as { data?: unknown[]; meta?: { cursor?: string } };

		allItems.push(...((response.data ?? []) as IDataObject[]));
		lastMeta = { ...(response.meta ?? {}) };

		if (!returnAll || !response.meta?.cursor) {
			break;
		}

		cursor = response.meta.cursor;
	}

	const hasMeta = Object.keys(lastMeta).length > 0;

	// n8n's output view only renders `json` - a sibling `meta` key on the item is invisible in
	// the UI and unreachable via expressions, so the continuation cursor is nested inside `json`
	// instead, under a key that won't collide with the API's own fields.
	return allItems.map((item) => ({
		json: hasMeta ? { ...item, _pagination: lastMeta } : item,
		pairedItem: { item: i },
	}));
}
