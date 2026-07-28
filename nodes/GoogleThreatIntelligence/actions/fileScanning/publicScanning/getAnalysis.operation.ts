import type { IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource, IScanOptions } from '../../../interfaces';

const properties: INodeProperties[] = [
	{
		displayName: 'Analysis ID',
		name: 'analysisId',
		type: 'string',
		required: true,
		default: '',
		placeholder: 'e.g. u-12345abc...',
		description: 'The analysis ID returned after submitting a file or URL',
	},
	{
		displayName: 'Wait for Completion',
		name: 'waitForCompletion',
		type: 'boolean',
		default: false,
		description: 'Whether to poll the analysis endpoint until status is "completed"',
	},
	{
		displayName: 'Poll Interval (Seconds)',
		name: 'pollInterval',
		type: 'number',
		default: 15,
		description: 'How many seconds to wait between polling attempts',
		typeOptions: { minValue: 5, maxValue: 300 },
		displayOptions: {
			show: {
				waitForCompletion: [true],
			},
		},
	},
	{
		displayName: 'Timeout (Seconds)',
		name: 'timeout',
		type: 'number',
		default: 300,
		description: 'Maximum total time (in seconds) to wait for completion',
		typeOptions: { minValue: 30, maxValue: 3600 },
		displayOptions: {
			show: {
				waitForCompletion: [true],
			},
		},
	},
];

const displayOptions = {
	show: {
		resource: ['publicScanning'],
		operation: ['getAnalysis'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const cleanAnalysisId = (this.getNodeParameter('analysisId', i) as string).trim();
	const waitForCompletion = this.getNodeParameter('waitForCompletion', i, false) as boolean;

	if (waitForCompletion) {
		const pollInterval = this.getNodeParameter('pollInterval', i, 15) as number;
		const timeout = this.getNodeParameter('timeout', i, 300) as number;
		const scanOptions: IScanOptions = { waitForCompletion: true, pollInterval, timeout };
		const finalAnalysis = await utils.pollAnalysis(this, cleanAnalysisId, false, scanOptions, i);

		return this.helpers.constructExecutionMetaData(
			this.helpers.returnJsonArray({
				data: finalAnalysis,
				...(finalAnalysis.meta ? { meta: finalAnalysis.meta } : {}),
			} as any),
			{ itemData: { item: i } },
		);
	}

	const response = (await apiRequest.call(
		this,
		{ method: 'GET', endpoint: `/analyses/${cleanAnalysisId}` },
		Resource.PublicScanning,
	)) as { data: unknown; meta?: unknown };

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response as any), {
		itemData: { item: i },
	});
}
