import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';

const properties: INodeProperties[] = [
	{
		displayName: 'IP Address',
		name: 'ipAddress',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. 8.8.8.8',
		description: 'The IPv4 or IPv6 address to look up',
	},
];

const displayOptions = {
	show: {
		resource: ['iocEnrichment'],
		operation: ['getIpReport'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const raw = this.getNodeParameter('ipAddress', i) as string;
	const ip = utils.validateIp(raw);

	const response = (await apiRequest.call(
		this,
		{ method: 'GET', endpoint: `/ip_addresses/${ip}` },
		Resource.IocEnrichment,
	)) as IDataObject;

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response), {
		itemData: { item: i },
	});
}
