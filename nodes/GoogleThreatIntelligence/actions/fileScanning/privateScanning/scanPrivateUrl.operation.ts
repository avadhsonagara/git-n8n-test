import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { IScanOptions, Resource } from '../../../interfaces';
import * as local from './commonDescription';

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
		description:
			'Whether to wait for the private analysis to complete and return a simplified version of the resulting URL report, instead of just the submission acknowledgment',
	},
	{
		displayName: 'Poll Interval (Seconds)',
		name: 'pollInterval',
		type: 'number',
		default: 15,
		description: 'How many seconds to wait between polling attempts while waiting for the analysis to complete',
		typeOptions: { minValue: 5, maxValue: 300 },
		displayOptions: { show: { simplify: [true] } },
	},
	{
		displayName: 'Timeout (Seconds)',
		name: 'timeout',
		type: 'number',
		default: 300,
		description: 'Maximum total time (in seconds) to wait for the analysis to complete',
		typeOptions: { minValue: 30, maxValue: 3600 },
		displayOptions: { show: { simplify: [true] } },
	},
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
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;
	const body: IDataObject = { url };

	if (additionalFields.sandboxes?.length) body.sandboxes = additionalFields.sandboxes.join(',');
	if (additionalFields.retentionPeriodDays !== undefined)
		body.retention_period_days = additionalFields.retentionPeriodDays;
	if (additionalFields.storageRegion) body.storage_region = additionalFields.storageRegion;
	if (additionalFields.interactionSandbox) body.interaction_sandbox = additionalFields.interactionSandbox;
	if (additionalFields.interactionTimeout !== undefined)
		body.interaction_timeout = additionalFields.interactionTimeout;

	// The private URL scan endpoint expects application/x-www-form-urlencoded, not JSON -
	// a JSON body gets rejected with a 400 ("data" field is missing from request).
	const submission = (await apiRequest.call(
		this,
		{ method: 'POST', endpoint: '/private/urls', body, formUrlEncoded: true },
		Resource.PrivateScanning,
	)) as { data: { id: string } };

	if (!simplify) {
		return this.helpers.constructExecutionMetaData(
			this.helpers.returnJsonArray(utils.unwrapJsonApiData(submission as any)),
			{ itemData: { item: i } },
		);
	}

	const pollInterval = this.getNodeParameter('pollInterval', i, 15) as number;
	const timeout = this.getNodeParameter('timeout', i, 300) as number;
	const scanOptions: IScanOptions = { waitForCompletion: true, pollInterval, timeout };
	const analysis = await utils.pollAnalysis(this, submission.data.id, true, scanOptions, i);

	// The submission ID is opaque (not a valid /private/urls/{id} lookup key) - the completed
	// analysis' meta carries the real URL report ID to fetch the report by.
	const urlId = analysis.meta?.url_info?.id as string;
	const report = (await apiRequest.call(
		this,
		{
			method: 'GET',
			endpoint: `/private/urls/${urlId}`,
			qs: { attributes: SIMPLIFIED_FIELDS.join(',') },
		},
		Resource.PrivateScanning,
	)) as IDataObject;

	const result = utils.simplifyIocAttributes(report, SIMPLIFIED_FIELDS, { includeId: false });

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
		itemData: { item: i },
	});
}
