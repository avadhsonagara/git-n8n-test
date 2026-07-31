import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

const properties: INodeProperties[] = [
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
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
		filter?: string;
		orderBy?: string;
		pageSize?: number;
		cursor?: string;
	};

	const qs: IDataObject = {};
	if (additionalFields.filter?.trim()) qs.filter = additionalFields.filter.trim();
	if (additionalFields.orderBy?.trim()) qs.orderBy = additionalFields.orderBy.trim();

	const response = (await apiRequest.call(
		this,
		{
			method: 'GET',
			endpoint: local.rsAlertPath(projectId, 'alerts'),
			qs: {
				...qs,
				...(additionalFields.pageSize ? { pageSize: additionalFields.pageSize } : {}),
				...(additionalFields.cursor ? { pageToken: additionalFields.cursor } : {}),
			},
			useGtiBase: true,
			projectId,
		},
		Resource.RsAlert,
	)) as { alerts?: unknown[]; data?: unknown[] };

	const items = (response.alerts ?? response.data ?? []) as IDataObject[];

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(items), {
		itemData: { item: i },
	});
}
