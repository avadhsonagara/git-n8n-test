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
				displayName: 'Sandboxes (URL)',
				name: 'sandboxes',
				type: 'multiOptions',
				default: [],
				options: [
					{ name: 'Chrome Headless Linux', value: 'chrome_headless_linux' },
					{ name: 'CAPE Windows', value: 'cape_win' },
					{ name: 'Zenbox Windows', value: 'zenbox_windows' },
				],
				description: 'Select one or more sandboxes to run the URL in',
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
		sandboxes?: string[];
		retentionPeriodDays?: number;
		storageRegion?: string;
		interactionSandbox?: string;
		interactionTimeout?: number;
	};

	const url = (this.getNodeParameter('urlValue', i) as string).trim();
	const body: IDataObject = { url };

	if (additionalFields.sandboxes?.length) body.sandboxes = additionalFields.sandboxes.join(',');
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
