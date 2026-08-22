import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { NodeOperationError, updateDisplayOptions } from 'n8n-workflow';

import { apiRequest, uploadFile } from '../../../transport';
import { utils } from '../../../helpers';
import { IPrivateScanUploadOptions, IScanOptions, Resource } from '../../../interfaces';
import * as local from './commonDescription';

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
		displayName: 'Binary Property',
		name: 'binaryPropertyName',
		type: 'string',
		required: true,
		default: 'data',
		description: 'Name of the binary property containing the file to upload',
	},
	{
		displayName: 'Simplify',
		name: 'simplify',
		type: 'boolean',
		default: false,
		description:
			'Whether to wait for the private analysis to complete and return a simplified version of the resulting file report, instead of just the submission acknowledgment',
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
				displayName: 'Command Line',
				name: 'commandLine',
				type: 'string',
				default: '',
				placeholder: 'e.g. sample.exe --arg',
				description: 'Command line parameters to execute the file with during dynamic execution',
			},
			{
				displayName: 'Disable Sandbox',
				name: 'disableSandbox',
				type: 'boolean',
				default: false,
				description: 'Whether to disable dynamic execution in sandboxes',
			},
			{
				displayName: 'Enable Internet Access',
				name: 'enableInternet',
				type: 'boolean',
				default: false,
				description: 'Whether to allow internet access during dynamic execution',
			},
			local.rInteractionSandbox,
			local.rInteractionTimeout,
			{
				displayName: 'Intercept TLS',
				name: 'interceptTls',
				type: 'boolean',
				default: false,
				description: 'Whether to intercept TLS traffic during dynamic execution',
			},
			{
				displayName: 'Locale',
				name: 'locale',
				type: 'options',
				default: 'EN_US',
				options: [
					{ name: 'English (US)', value: 'EN_US' },
					{ name: 'Arabic (SA)', value: 'AR_SA' },
					{ name: 'German (DE)', value: 'DE_DE' },
					{ name: 'Spanish (ES)', value: 'ES_ES' },
					{ name: 'Portuguese (BR)', value: 'PT_BR' },
				],
				description: 'Preferred sandbox locale',
			},
			local.rRetentionPeriodDays,
			local.rStorageRegion,
			{
				displayName: 'ZIP Password',
				name: 'password',
				type: 'string',
				typeOptions: { password: true },
				default: '',
				description:
					'Optional password to decompress and scan a file contained in a password-protected ZIP archive',
			},
		],
	},
];

const displayOptions = {
	show: {
		resource: ['privateScanning'],
		operation: ['scanPrivateFile'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as IPrivateScanUploadOptions;
	const binaryPropertyName = this.getNodeParameter('binaryPropertyName', i) as string;
	const simplify = this.getNodeParameter('simplify', i, false) as boolean;
	const { buffer, fileName } = await utils.readBinaryData(this, i, binaryPropertyName);
	if (!buffer || buffer.length === 0) {
		throw new NodeOperationError(this.getNode(), 'Binary data is empty or missing.', { itemIndex: i });
	}

	const uploadOptions: IPrivateScanUploadOptions = {
		password: additionalFields.password?.trim(),
		commandLine: additionalFields.commandLine?.trim(),
		disableSandbox: additionalFields.disableSandbox,
		enableInternet: additionalFields.enableInternet,
		interceptTls: additionalFields.interceptTls,
		retentionPeriodDays: additionalFields.retentionPeriodDays,
		storageRegion: additionalFields.storageRegion,
		interactionSandbox: additionalFields.interactionSandbox,
		interactionTimeout: additionalFields.interactionTimeout,
		locale: additionalFields.locale,
	};

	const submission = (await uploadFile.call(this, buffer, fileName, true, i, uploadOptions)) as {
		data: { id: string };
	};

	if (!simplify) {
		return this.helpers.constructExecutionMetaData(
			this.helpers.returnJsonArray(utils.unwrapJsonApiData(submission as unknown as IDataObject)),
			{ itemData: { item: i } },
		);
	}

	const pollInterval = this.getNodeParameter('pollInterval', i, 15) as number;
	const timeout = this.getNodeParameter('timeout', i, 300) as number;
	const scanOptions: IScanOptions = { waitForCompletion: true, pollInterval, timeout };
	const analysis = await utils.pollAnalysis(this, submission.data.id, true, scanOptions, i);

	// The submission ID is opaque (not a valid /private/files/{hash} lookup key) - the completed
	// analysis' meta carries the real SHA-256 to fetch the file report by.
	const sha256 = analysis.meta?.file_info?.sha256 as string;
	const report = (await apiRequest.call(
		this,
		{
			method: 'GET',
			endpoint: `/private/files/${sha256}`,
			qs: { attributes: SIMPLIFIED_FIELDS.join(',') },
		},
		Resource.PrivateScanning,
	)) as IDataObject;

	const result = utils.simplifyIocAttributes(report, SIMPLIFIED_FIELDS);

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
		itemData: { item: i },
	});
}
