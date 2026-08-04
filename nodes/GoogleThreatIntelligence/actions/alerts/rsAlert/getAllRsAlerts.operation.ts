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
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [
			local.rFilter,
			{
				displayName: 'Order By',
				name: 'orderBy',
				type: 'string',
				default: '',
				placeholder: 'e.g. audit.create_time desc',
				description: 'Order by criteria (e.g. audit.create_time desc, severity_analysis.severity_level desc)',
			},
			local.rPageSize,
			local.rCursor,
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
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
		filter?: string;
		orderBy?: string;
		pageSize?: number;
		cursor?: string;
	};

	const qs: IDataObject = {};
	if (additionalFields.filter?.trim()) qs.filter = additionalFields.filter.trim();
	if (additionalFields.orderBy?.trim()) qs.orderBy = additionalFields.orderBy.trim();

	const allItems: IDataObject[] = [];
	let pageToken = additionalFields.cursor?.trim() || undefined;
	const MAX_PAGES = 1000;

	for (let page = 0; page < MAX_PAGES; page++) {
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

		allItems.push(...((response.alerts ?? response.data ?? []) as IDataObject[]));

		if (!returnAll) {
			if (response.nextPageToken) {
				return this.helpers.constructExecutionMetaData(
					this.helpers.returnJsonArray([{ data: allItems, nextPageToken: response.nextPageToken }]),
					{ itemData: { item: i } }
				);
			} else {
				return this.helpers.constructExecutionMetaData(
					this.helpers.returnJsonArray([{ data: allItems }]),
					{ itemData: { item: i } }
				);
			}
		}

		if (!response.nextPageToken) break;
		pageToken = response.nextPageToken;
	}

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(allItems), {
		itemData: { item: i },
	});
}
