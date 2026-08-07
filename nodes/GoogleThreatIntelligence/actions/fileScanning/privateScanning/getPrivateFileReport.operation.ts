import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

// Matches the field list scanPrivateFile's own Simplify option resolves the report to, for
// consistency between "submit + simplify" and "look up an existing report + simplify".
const SIMPLIFIED_FIELDS = [
	'size',
	'meaningful_name',
	'magika',
	'names',
	'threat_severity',
	'tags',
	'gti_assessment',
	'exiftool',
	'magic',
];

const properties: INodeProperties[] = [
	{
		displayName: 'File Hash',
		name: 'fileHash',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 11a77c3d96c06974b53d7f40a577e6813739eb5c811b2a86f59038ea90add772',
		description: 'MD5 (32 chars), SHA1 (40 chars), or SHA256 (64 chars) hash of the privately scanned file',
	},
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: false,
		description: 'Whether to return a simplified version of the response instead of the raw data',
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [local.rXTool],
	},
];

const displayOptions = {
	show: {
		resource: ['privateScanning'],
		operation: ['getPrivateFileReport'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as { xTool?: string };
	const extraHeaders: Record<string, string> = {};
	if (additionalFields.xTool?.trim()) extraHeaders['x-tool'] = additionalFields.xTool.trim();

	const rawHash = (this.getNodeParameter('fileHash', i) as string).trim();
	const hash = utils.validateHash(rawHash);
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;

	const response = (await apiRequest.call(
		this,
		{
			method: 'GET',
			endpoint: `/private/files/${hash}`,
			headers: extraHeaders,
			qs: simplify ? { attributes: SIMPLIFIED_FIELDS.join(',') } : undefined,
		},
		Resource.PrivateScanning,
	)) as IDataObject;

	const result = simplify
		? utils.simplifyIocAttributes(response, SIMPLIFIED_FIELDS)
		: utils.unwrapJsonApiData(response);

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
		itemData: { item: i },
	});
}
