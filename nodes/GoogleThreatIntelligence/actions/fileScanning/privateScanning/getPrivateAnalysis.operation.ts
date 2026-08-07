import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource, IScanOptions } from '../../../interfaces';
import * as local from './commonDescription';

// Same field list as public getAnalysis - the /private/analyses/{id} response shares the same
// attributes schema.
const SIMPLIFIED_FIELDS = ['status', 'stats', 'gti_assessment', 'date', 'url', 'final_url', 'web_category', 'tags'];

const properties: INodeProperties[] = [
	{
		displayName: 'Analysis ID',
		name: 'analysisId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. u-12345abc...',
		description: 'The private analysis ID returned after submitting a file or URL',
	},
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: false,
		description: 'Whether to return a simplified version of the response instead of the raw data',
	},
	{
		displayName: 'Wait for Completion',
		name: 'waitForCompletion',
		type: 'boolean',
		default: false,
		description: 'Whether to poll the private analysis endpoint until status is "completed"',
	},
	{
		displayName: 'Poll Interval (Seconds)',
		name: 'pollInterval',
		type: 'number',
		default: 15,
		description: 'How many seconds to wait between polling attempts',
		typeOptions: { minValue: 5, maxValue: 300 },
		displayOptions: { show: { waitForCompletion: [true] } },
	},
	{
		displayName: 'Timeout (Seconds)',
		name: 'timeout',
		type: 'number',
		default: 300,
		description: 'Maximum total time (in seconds) to wait for completion',
		typeOptions: { minValue: 30, maxValue: 3600 },
		displayOptions: { show: { waitForCompletion: [true] } },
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
		operation: ['getPrivateAnalysis'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as { xTool?: string };
	const extraHeaders: Record<string, string> = {};
	if (additionalFields.xTool?.trim()) extraHeaders['x-tool'] = additionalFields.xTool.trim();

	const cleanAnalysisId = (this.getNodeParameter('analysisId', i) as string).trim();
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;
	const waitForCompletion = this.getNodeParameter('waitForCompletion', i, false) as boolean;

	if (waitForCompletion) {
		const pollInterval = this.getNodeParameter('pollInterval', i, 15) as number;
		const timeout = this.getNodeParameter('timeout', i, 300) as number;
		const scanOptions: IScanOptions = { waitForCompletion: true, pollInterval, timeout };
		const finalAnalysis = await utils.pollAnalysis(this, cleanAnalysisId, true, scanOptions, i);

		const result = simplify
			? utils.simplifyAnalysis(
					{ data: finalAnalysis, ...(finalAnalysis.meta ? { meta: finalAnalysis.meta } : {}) },
					SIMPLIFIED_FIELDS,
				)
			: (finalAnalysis as unknown as IDataObject);

		return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
			itemData: { item: i },
		});
	}

	const response = (await apiRequest.call(
		this,
		{
			method: 'GET',
			endpoint: `/private/analyses/${cleanAnalysisId}`,
			headers: extraHeaders,
			qs: simplify ? { attributes: SIMPLIFIED_FIELDS.join(',') } : undefined,
		},
		Resource.PrivateScanning,
	)) as IDataObject;

	const result = simplify ? utils.simplifyAnalysis(response, SIMPLIFIED_FIELDS) : utils.unwrapJsonApiData(response);

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
		itemData: { item: i },
	});
}
