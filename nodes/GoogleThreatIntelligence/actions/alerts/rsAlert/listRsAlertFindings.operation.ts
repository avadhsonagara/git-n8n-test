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
];

const displayOptions = {
	show: {
		resource: ['rsAlert'],
		operation: ['listRsAlertFindings'],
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

	const qs: IDataObject = {};
	if (additionalFields.filter?.trim()) qs.filter = additionalFields.filter.trim();

	const allItems: IDataObject[] = [];
	let pageToken = additionalFields.cursor?.trim() || undefined;
	let lastMeta: IDataObject = {};

	while (true) {
		const response = (await apiRequest.call(
			this,
			{
				method: 'GET',
				endpoint: local.rsAlertPath(projectId, 'findings'),
				qs: {
					...qs,
					pageSize: additionalFields.pageSize || 100,
					...(pageToken ? { pageToken } : {}),
				},
				useGtiBase: true,
				projectId,
			},
			Resource.RsAlert,
		)) as { findings?: unknown[]; data?: unknown[]; nextPageToken?: string };

		const items = (response.findings ?? response.data ?? []) as IDataObject[];
		allItems.push(...(simplify ? items.map((it) => utils.simplifyRsFinding(it)) : items));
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
