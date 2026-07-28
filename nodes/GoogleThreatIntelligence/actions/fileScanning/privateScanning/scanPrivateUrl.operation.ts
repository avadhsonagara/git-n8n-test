import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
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
		options: [
			{
				displayName: 'User-Agent (URL)',
				name: 'urlUserAgent',
				type: 'string',
				default: '',
				description: 'Custom User-Agent header for URL fetching',
			},
			{
				displayName: 'Sandboxes (URL)',
				name: 'sandboxes',
				type: 'string',
				default: '',
				placeholder: 'e.g. chrome_headless_linux',
				description:
					'Specific sandboxes to run the URL in (e.g., chrome_headless_linux for comprehensive observations)',
			},
			local.rRetentionPeriodDays,
			local.rStorageRegion,
			local.rInteractionSandbox,
			local.rInteractionTimeout,
		],
	},
];

const displayOptions = {
	show: {
		resource: ['privateScanning'],
		operation: ['scanPrivateUrl'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as {
		urlUserAgent?: string;
		sandboxes?: string;
		retentionPeriodDays?: number;
		storageRegion?: string;
		interactionSandbox?: string;
		interactionTimeout?: number;
	};

	const url = (this.getNodeParameter('urlValue', i) as string).trim();
	const body: IDataObject = { url };

	if (additionalFields.urlUserAgent?.trim()) body.user_agent = additionalFields.urlUserAgent.trim();
	if (additionalFields.sandboxes?.trim()) body.sandboxes = additionalFields.sandboxes.trim();
	if (additionalFields.retentionPeriodDays !== undefined)
		body.retention_period_days = additionalFields.retentionPeriodDays;
	if (additionalFields.storageRegion) body.storage_region = additionalFields.storageRegion;
	if (additionalFields.interactionSandbox) body.interaction_sandbox = additionalFields.interactionSandbox;
	if (additionalFields.interactionTimeout !== undefined)
		body.interaction_timeout = additionalFields.interactionTimeout;

	const response = await apiRequest.call(
		this,
		{ method: 'POST', endpoint: '/private/urls', body },
		Resource.PrivateScanning,
	);

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response as any), {
		itemData: { item: i },
	});
}
