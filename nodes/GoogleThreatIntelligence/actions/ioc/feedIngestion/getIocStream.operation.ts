import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';

// The API's own per-request page-size ceiling - not a user-facing cap.
const IOC_STREAM_PAGE_SIZE_MAX = 40;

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
		default: IOC_STREAM_PAGE_SIZE_MAX,
		typeOptions: { minValue: 1 },
		description:
			'Max number of results to return in total. Automatically fetches multiple pages behind the scenes if needed - a higher value means more sequential API calls, which take longer and are more likely to hit rate limiting. Ignored when Return All is on.',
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
					'Space-separated filter expression for the IOC stream (e.g. entity_type:file, origin:hunting, source_type:saved_search, entity_id:<id>, source_id:<id>, notification_tag:<name>, date:<ISO8601>+/-)',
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
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;
	const limit = returnAll ? undefined : (this.getNodeParameter('limit', i, IOC_STREAM_PAGE_SIZE_MAX) as number);
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
		descriptorsOnly?: boolean;
		filter?: string;
		order?: string;
	};

	const qs: IDataObject = {};
	if (additionalFields.filter?.trim()) qs.filter = additionalFields.filter.trim();
	if (additionalFields.order?.trim()) qs.order = additionalFields.order.trim();
	if (additionalFields.descriptorsOnly) qs.descriptors_only = true;

	const allItems: IDataObject[] = [];
	let cursor: string | undefined;

	while (true) {
		const pageSize =
			limit === undefined ? IOC_STREAM_PAGE_SIZE_MAX : Math.min(IOC_STREAM_PAGE_SIZE_MAX, limit - allItems.length);

		const response = (await apiRequest.call(
			this,
			{
				method: 'GET',
				endpoint: '/ioc_stream',
				qs: {
					...qs,
					limit: pageSize,
					...(cursor ? { cursor } : {}),
				},
			},
			Resource.FeedIngestion,
		)) as { data?: unknown[]; meta?: { cursor?: string } };

		const items = (response.data ?? []) as IDataObject[];
		allItems.push(
			...(simplify
				? items.map((it) => utils.simplifyIocStreamItem(it))
				: items.map((it) => utils.flattenAttributes(it))),
		);

		if (!response.meta?.cursor || (limit !== undefined && allItems.length >= limit)) {
			break;
		}

		cursor = response.meta.cursor;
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
