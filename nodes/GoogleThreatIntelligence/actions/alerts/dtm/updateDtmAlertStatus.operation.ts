import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { NodeOperationError, updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

const properties: INodeProperties[] = [
	local.rAlertId,
	{
		displayName: 'Status',
		name: 'status',
		type: 'options',
		required: true,
		default: 'read',
		description: 'New status for the DTM alert',
		options: [
			{ name: 'Closed', value: 'closed' },
			{ name: 'Duplicate', value: 'duplicate' },
			{ name: 'Escalated', value: 'escalated' },
			{ name: 'In Progress', value: 'in_progress' },
			{ name: 'New', value: 'new' },
			{ name: 'No Action Required', value: 'no_action_required' },
			{ name: 'Not Relevant', value: 'not_relevant' },
			{ name: 'Read', value: 'read' },
			{ name: 'Tracked External', value: 'tracked_external' },
		],
	},
];

const displayOptions = {
	show: {
		resource: ['dtm'],
		operation: ['updateDtmAlertStatus'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const alertId = ((this.getNodeParameter('alertId', i) as string) || '').trim();
	if (!alertId) {
		throw new NodeOperationError(this.getNode(), 'Alert ID is required.', { itemIndex: i });
	}
	const status = this.getNodeParameter('status', i) as string;

	const response = (await apiRequest.call(
		this,
		{ method: 'PATCH', endpoint: `/dtm/alerts/${alertId}`, body: { status } },
		Resource.DTM,
	)) as IDataObject;

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response), {
		itemData: { item: i },
	});
}
