import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

// Matches the field list scanPrivateUrl's own Simplify option resolves the report to, for
// consistency between "submit + simplify" and "look up an existing report + simplify".
const SIMPLIFIED_FIELDS = [
	'url',
	'last_http_response_headers',
	'last_http_response_content_length',
	'title',
	'last_http_response_code',
	'tld',
	'tags',
	'gti_assessment',
	'threat_severity',
];

const properties: INodeProperties[] = [
	local.rUrlValue,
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
		operation: ['getPrivateUrlReport'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as { xTool?: string };
	const extraHeaders: Record<string, string> = {};
	if (additionalFields.xTool?.trim()) extraHeaders['x-tool'] = additionalFields.xTool.trim();

	const rawUrl = (this.getNodeParameter('urlValue', i) as string).trim();
	const id = utils.encodeUrlForVt(rawUrl);
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;

	try {
		const response = (await apiRequest.call(
			this,
			{
				method: 'GET',
				endpoint: `/private/urls/${id}`,
				headers: extraHeaders,
				qs: simplify ? { attributes: SIMPLIFIED_FIELDS.join(',') } : undefined,
			},
			Resource.PrivateScanning,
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
		throw utils.humanizeUrlIdInError(error, id, rawUrl);
	}
}
