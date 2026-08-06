import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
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
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: false,
		description: 'Whether to return a simplified version of the response instead of the raw data',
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
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;

	const response = (await apiRequest.call(
		this,
		{ method: 'GET', endpoint: local.rsAlertPath(projectId, `findings/${findingId}`), useGtiBase: true, projectId },
		Resource.RsAlert,
	)) as IDataObject;

	const result = simplify ? utils.simplifyRsFinding(response) : response;

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
		itemData: { item: i },
	});
}
