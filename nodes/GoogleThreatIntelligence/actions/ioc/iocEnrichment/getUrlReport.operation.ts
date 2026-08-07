import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';

const SIMPLIFIED_FIELDS = [
	'url',
	'last_analysis_stats',
	'threat_severity',
	'categories',
	'reputation',
	'user_agent',
	'tld',
	'gti_assessment',
	'total_votes',
	'title',
];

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
		resource: ['iocEnrichment'],
		operation: ['getUrlReport'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const raw = this.getNodeParameter('urlValue', i) as string;
	const id = utils.encodeUrlForVt(raw);
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;

	try {
		const response = (await apiRequest.call(
			this,
			{
				method: 'GET',
				endpoint: `/urls/${id}`,
				// Ask the API to return only the fields we need - smaller response, no client-side stripping.
				qs: simplify ? { attributes: SIMPLIFIED_FIELDS.join(',') } : undefined,
			},
			Resource.IocEnrichment,
		)) as IDataObject;

		const result = simplify
			? utils.simplifyIocAttributes(response, SIMPLIFIED_FIELDS, { includeId: false })
			: utils.unwrapJsonApiData(response);

		return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
			itemData: { item: i },
		});
	} catch (error) {
		// The API's own error text embeds the encoded ID (e.g. `URL "aHR0cHM6Ly8..." not
		// found`) - restore the original URL so the error is actually readable.
		throw utils.humanizeUrlIdInError(error, id, raw);
	}
}
