import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';

const properties: INodeProperties[] = [
	{
		displayName: 'File Hash',
		name: 'fileHash',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 275a021bbfb6489e54d471899f7db9d1663fc695ec2fe2a2c4538aabf651fd0f',
		description: 'MD5 (32 chars), SHA1 (40 chars), or SHA256 (64 chars) hash of the file',
	},
];

const displayOptions = {
	show: {
		resource: ['iocEnrichment'],
		operation: ['getFileReport'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const raw = this.getNodeParameter('fileHash', i) as string;
	const hash = utils.validateHash(raw);

	const response = (await apiRequest.call(
		this,
		{ method: 'GET', endpoint: `/files/${hash}` },
		Resource.IocEnrichment,
	)) as IDataObject;

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response), {
		itemData: { item: i },
	});
}
