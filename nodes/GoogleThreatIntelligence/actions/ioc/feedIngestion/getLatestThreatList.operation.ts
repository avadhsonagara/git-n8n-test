import type { IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

const properties: INodeProperties[] = [
	local.rThreatListId,
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: local.threatListAdditionalFieldOptions,
	},
];

const displayOptions = {
	show: {
		resource: ['feedIngestion'],
		operation: ['getLatestThreatList'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const threatListId = this.getNodeParameter('threatListId', i) as string;
	const additionalFields = this.getNodeParameter('additionalFields', i, {});
	const qs = local.buildThreatListQs(additionalFields as any);

	const response = (await apiRequest.call(
		this,
		{ method: 'GET', endpoint: `/threat_lists/${threatListId}/latest`, qs },
		Resource.FeedIngestion,
	)) as any;

	if (typeof response === 'string' || (qs.format && qs.format !== 'json')) {
		return this.helpers.constructExecutionMetaData(
			this.helpers.returnJsonArray({ result: response }),
			{ itemData: { item: i } },
		);
	}

	const items = Array.isArray(response?.iocs)
		? response.iocs
		: Array.isArray(response?.data)
			? response.data
			: [response];

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(items), {
		itemData: { item: i },
	});
}
