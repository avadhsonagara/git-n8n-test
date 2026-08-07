import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';

const SIMPLIFIED_FIELDS = [
	'last_analysis_stats',
	'threat_severity',
	'categories',
	'reputation',
	'registrar',
	'tld',
	'gti_assessment',
	'total_votes',
	'tags',
];

const properties: INodeProperties[] = [
	{
		displayName: 'Domain',
		name: 'domain',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. example.com',
		description: 'The domain name to look up',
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
		operation: ['getDomainReport'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const raw = this.getNodeParameter('domain', i) as string;
	const domain = utils.validateDomain(raw);
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;

	const response = (await apiRequest.call(
		this,
		{
			method: 'GET',
			endpoint: `/domains/${domain}`,
			// Ask the API to return only the fields we need - smaller response, no client-side stripping.
			qs: simplify ? { attributes: SIMPLIFIED_FIELDS.join(',') } : undefined,
		},
		Resource.IocEnrichment,
	)) as IDataObject;

	const result = simplify
		? utils.simplifyIocAttributes(response, SIMPLIFIED_FIELDS)
		: utils.unwrapJsonApiData(response);

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
		itemData: { item: i },
	});
}
