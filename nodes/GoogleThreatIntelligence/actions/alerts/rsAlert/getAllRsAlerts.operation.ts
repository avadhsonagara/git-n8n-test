import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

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
	local.rLimit,
	{
		displayName: 'Filter',
		name: 'filter',
		type: 'string',
		default: 'state = "NEW"',
		placeholder: 'e.g. state = "NEW" OR state = "TRIAGED"',
		description:
			'Filter expression (e.g. state = "NEW", audit.create_time >= "2026-04-03T00:00:00Z"). Defaults to NEW alerts only - an unfiltered fetch across every state is a much larger, slower query. Clear this field to fetch all states.',
	},
	{
		displayName: 'Sort',
		name: 'sortOptions',
		type: 'collection',
		placeholder: 'Add Sort Option',
		default: {},
		options: [
			{
				displayName: 'Order By',
				name: 'orderBy',
				type: 'string',
				default: '',
				placeholder: 'e.g. audit.create_time desc',
				description: 'Order by criteria (e.g. audit.create_time desc, severity_analysis.severity_level desc)',
			},
		],
	},
];

const displayOptions = {
	show: {
		resource: ['rsAlert'],
		operation: ['getAllRsAlerts'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const projectId = await utils.getProjectId(this, i);
	const returnAll = this.getNodeParameter('returnAll', i, false) as boolean;
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;
	const filter = this.getNodeParameter('filter', i, 'state = "NEW"') as string;
	const sortOptions = this.getNodeParameter('sortOptions', i, {}) as { orderBy?: string };
	// undefined (Return All) means "no cap" - every other case is a real target item count that
	// may take more than one page to reach.
	const limit = returnAll ? undefined : (this.getNodeParameter('limit', i, local.RS_PAGE_SIZE_MAX) as number);

	const qs: IDataObject = {};
	if (filter.trim()) qs.filter = filter.trim();
	if (sortOptions.orderBy?.trim()) qs.orderBy = sortOptions.orderBy.trim();

	const allItems: IDataObject[] = [];
	let pageToken: string | undefined;

	while (true) {
		// Always request the API's max per call, except the final call when Limit is set -
		// then request exactly what's still needed so the last page isn't over-fetched.
		const pageSize =
			limit === undefined ? local.RS_PAGE_SIZE_MAX : Math.min(local.RS_PAGE_SIZE_MAX, limit - allItems.length);

		const response = (await apiRequest.call(
			this,
			{
				method: 'GET',
				endpoint: local.rsAlertPath(projectId, 'alerts'),
				qs: {
					...qs,
					pageSize,
					...(pageToken ? { pageToken } : {}),
				},
				useGtiBase: true,
				projectId,
			},
			Resource.RsAlert,
		)) as { alerts?: unknown[]; data?: unknown[]; nextPageToken?: string };

		const items = (response.alerts ?? response.data ?? []) as IDataObject[];
		allItems.push(...(simplify ? items.map((it) => utils.simplifyRsAlert(it)) : items));

		if (!response.nextPageToken || (limit !== undefined && allItems.length >= limit)) {
			break;
		}

		pageToken = response.nextPageToken;
	}

	// The API may return more than requested on the last page - never hand back more than asked.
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
