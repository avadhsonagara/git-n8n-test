import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { NodeOperationError, updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

const properties: INodeProperties[] = [local.rAlertId];

const displayOptions = {
	show: {
		resource: ['dtm'],
		operation: ['getDtmAlert'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const alertId = ((this.getNodeParameter('alertId', i) as string) || '').trim();
	if (!alertId) {
		throw new NodeOperationError(this.getNode(), 'Alert ID is required.', { itemIndex: i });
	}

	const response = (await apiRequest.call(
		this,
		{ method: 'GET', endpoint: `/dtm/alerts/${alertId}` },
		Resource.DTM,
	)) as IDataObject;

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response), {
		itemData: { item: i },
	});
}
