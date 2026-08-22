import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';

const properties: INodeProperties[] = [
	{
		displayName: 'URL',
		name: 'urlValue',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'https://example.com',
		description: 'Full URL to submit for scanning',
	},
];

const displayOptions = {
	show: {
		resource: ['publicScanning'],
		operation: ['scanUrl'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const url = this.getNodeParameter('urlValue', i) as string;

	const response = await apiRequest.call(
		this,
		{ method: 'POST', endpoint: '/urls', body: { url }, formUrlEncoded: true },
		Resource.PublicScanning,
	);
	const result = utils.unwrapJsonApiData(response as unknown as IDataObject);

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
		itemData: { item: i },
	});
}
