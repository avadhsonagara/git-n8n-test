import type { IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

const properties: INodeProperties[] = [
	local.rUrlValue,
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

	const response = (await apiRequest.call(
		this,
		{ method: 'GET', endpoint: `/private/urls/${id}`, headers: extraHeaders },
		Resource.PrivateScanning,
	)) as { data: unknown };

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response as any), {
		itemData: { item: i },
	});
}
