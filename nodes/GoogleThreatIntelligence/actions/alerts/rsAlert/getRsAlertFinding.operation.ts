import type { IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

const properties: INodeProperties[] = [
	{
		displayName: 'Finding ID',
		name: 'findingId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. finding-12345',
		description: 'The RS finding identifier',
	},
];

const displayOptions = {
	show: {
		resource: ['rsAlert'],
		operation: ['getRsAlertFinding'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const projectId = await utils.getProjectId(this, i);
	const findingId = utils.parseResourceSegment(this.getNodeParameter('findingId', i) as string);

	const response = (await apiRequest.call(
		this,
		{ method: 'GET', endpoint: local.rsAlertPath(projectId, `findings/${findingId}`), useGtiBase: true, projectId },
		Resource.RsAlert,
	)) as { data: unknown };

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response as any), {
		itemData: { item: i },
	});
}
