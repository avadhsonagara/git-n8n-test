import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

const properties: INodeProperties[] = [
	local.rAlertId,
	{
		displayName: 'Status Action',
		name: 'statusAction',
		type: 'options',
		required: true,
		default: 'triage',
		description: 'The state transition action to apply to the RS alert',
		options: [
			{ name: 'Mark as Benign', value: 'benign' },
			{ name: 'Mark as Duplicate', value: 'duplicate' },
			{ name: 'Mark as Escalated', value: 'escalate' },
			{ name: 'Mark as Externally Tracked', value: 'trackExternally' },
			{ name: 'Mark as False Positive', value: 'falsePositive' },
			{ name: 'Mark as Not Actionable', value: 'notActionable' },
			{ name: 'Mark as Read', value: 'read' },
			{ name: 'Mark as Resolved', value: 'resolve' },
			{ name: 'Mark as Triaged', value: 'triage' },
		],
	},
];

const displayOptions = {
	show: {
		resource: ['rsAlert'],
		operation: ['updateRsAlertStatus'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const projectId = await utils.getProjectId(this, i);
	const alertId = utils.parseResourceSegment(this.getNodeParameter('alertId', i) as string);
	const statusAction = this.getNodeParameter('statusAction', i) as string;

	const response = (await apiRequest.call(
		this,
		{
			method: 'POST',
			endpoint: local.rsAlertPath(projectId, `alerts/${alertId}:${statusAction}`),
			useGtiBase: true,
			projectId,
		},
		Resource.RsAlert,
	)) as IDataObject;

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response as any), {
		itemData: { item: i },
	});
}
