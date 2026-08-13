import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

const properties: INodeProperties[] = [
	local.rIssueId,
	local.rAsmProjectIdListOnly,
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
		resource: ['asm'],
		operation: ['getAsmAlert'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const extraHeaders = await utils.getAsmExtraHeaders(this, i);
	const issueId = (this.getNodeParameter('issueId', i) as string).trim();
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;

	const response = (await apiRequest.call(
		this,
		{ method: 'GET', endpoint: `/asm/issues/${issueId}`, headers: extraHeaders },
		Resource.ASM,
	)) as { result?: IDataObject };

	const result = simplify ? utils.simplifyAsmAlert((response.result ?? response) as IDataObject) : response;

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
		itemData: { item: i },
	});
}
