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
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [local.rFilter],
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
	};
	const limit = returnAll ? undefined : (this.getNodeParameter('limit', i, local.RS_PAGE_SIZE_MAX) as number);

	const qs: IDataObject = {};
	if (additionalFields.filter?.trim()) qs.filter = additionalFields.filter.trim();

	const allItems: IDataObject[] = [];
	let pageToken: string | undefined;

	while (true) {
		const pageSize =
			limit === undefined ? local.RS_PAGE_SIZE_MAX : Math.min(local.RS_PAGE_SIZE_MAX, limit - allItems.length);

		const response = (await apiRequest.call(
			this,
			{
				method: 'GET',
				endpoint: local.rsAlertPath(projectId, 'findings'),
				qs: {
					...qs,
					pageSize,
					...(pageToken ? { pageToken } : {}),
				},
				useGtiBase: true,
				projectId,
			},
			Resource.RsAlert,
		)) as { findings?: unknown[]; data?: unknown[]; nextPageToken?: string };

		const items = (response.findings ?? response.data ?? []) as IDataObject[];
		allItems.push(...(simplify ? items.map((it) => utils.simplifyRsFinding(it)) : items));

		if (!response.nextPageToken || (limit !== undefined && allItems.length >= limit)) {
			break;
		}

		pageToken = response.nextPageToken;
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
