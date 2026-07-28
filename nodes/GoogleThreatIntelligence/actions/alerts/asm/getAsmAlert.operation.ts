import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

const properties: INodeProperties[] = [
	local.rIssueId,
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [local.rProjectIdOverride],
	},
];

const displayOptions = {
	show: {
		resource: ['asm'],
		operation: ['getAsmAlert'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const extraHeaders = await utils.getAsmExtraHeaders(this, i);
	const issueId = (this.getNodeParameter('issueId', i) as string).trim();

	const response = (await apiRequest.call(
		this,
		{ method: 'GET', endpoint: `/asm/issues/${issueId}`, headers: extraHeaders },
		Resource.ASM,
	)) as IDataObject;

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response), {
		itemData: { item: i },
	});
}
