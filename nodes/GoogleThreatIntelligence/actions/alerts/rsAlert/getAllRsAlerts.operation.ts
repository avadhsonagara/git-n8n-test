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
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [local.rFilter, local.rPageSize, local.rCursor],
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
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
		filter?: string;
		pageSize?: number;
		cursor?: string;
	};
	const sortOptions = this.getNodeParameter('sortOptions', i, {}) as { orderBy?: string };

	const qs: IDataObject = {};
	if (additionalFields.filter?.trim()) qs.filter = additionalFields.filter.trim();
	if (sortOptions.orderBy?.trim()) qs.orderBy = sortOptions.orderBy.trim();

	const allItems: IDataObject[] = [];
	let pageToken = additionalFields.cursor?.trim() || undefined;
	let lastMeta: IDataObject = {};

	while (true) {
		const response = (await apiRequest.call(
			this,
			{
				method: 'GET',
				endpoint: local.rsAlertPath(projectId, 'alerts'),
				qs: {
					...qs,
					pageSize: additionalFields.pageSize || 100,
					...(pageToken ? { pageToken } : {}),
				},
				useGtiBase: true,
				projectId,
			},
			Resource.RsAlert,
		)) as { alerts?: unknown[]; data?: unknown[]; nextPageToken?: string };

		const items = (response.alerts ?? response.data ?? []) as IDataObject[];
		allItems.push(...(simplify ? items.map((it) => utils.simplifyRsAlert(it)) : items));
		lastMeta = response.nextPageToken ? { nextPageToken: response.nextPageToken } : {};

		if (!returnAll || !response.nextPageToken) {
			break;
		}

		pageToken = response.nextPageToken;
	}

	const hasMeta = Object.keys(lastMeta).length > 0;

	// n8n's output view only renders `json` - a sibling `meta` key on the item is invisible in
	// the UI and unreachable via expressions, so the continuation token is nested inside `json`
	// instead, under a key that won't collide with the API's own fields.
	return allItems.map((item) => ({
		json: hasMeta ? { ...item, _pagination: lastMeta } : item,
		pairedItem: { item: i },
	}));
}
