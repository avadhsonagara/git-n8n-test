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
		placeholder: 'e.g. https://example.com/malicious-path',
		description: 'The full URL to look up',
	},
];

const displayOptions = {
	show: {
		resource: ['iocEnrichment'],
		operation: ['getUrlReport'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const raw = this.getNodeParameter('urlValue', i) as string;
	const id = utils.encodeUrlForVt(raw);

	try {
		const response = (await apiRequest.call(
			this,
			{ method: 'GET', endpoint: `/urls/${id}` },
			Resource.IocEnrichment,
		)) as IDataObject;

		return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response), {
			itemData: { item: i },
		});
	} catch (error) {
		// The API's own error text embeds the encoded ID (e.g. `URL "aHR0cHM6Ly8..." not
		// found`) - restore the original URL so the error is actually readable.
		throw utils.humanizeUrlIdInError(error, id, raw);
	}
}
