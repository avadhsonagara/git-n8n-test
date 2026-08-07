import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';

const SIMPLIFIED_FIELDS = [
	'last_analysis_stats',
	'threat_severity',
	'meaningful_name',
	'type_extension',
	'exiftool',
	'magic',
	'gti_assessment',
	'size',
];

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
		operation: ['getFileReport'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const raw = this.getNodeParameter('fileHash', i) as string;
	const hash = utils.validateHash(raw);
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;

	const response = (await apiRequest.call(
		this,
		{
			method: 'GET',
			endpoint: `/files/${hash}`,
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
