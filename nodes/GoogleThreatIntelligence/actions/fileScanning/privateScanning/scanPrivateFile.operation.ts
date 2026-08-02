import type { IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { NodeOperationError, updateDisplayOptions } from 'n8n-workflow';

import { uploadFile } from '../../../transport';
import { utils } from '../../../helpers';
import { IPrivateScanUploadOptions } from '../../../interfaces';
import * as local from './commonDescription';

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

	const response = await uploadFile.call(this, buffer, fileName, true, i, uploadOptions);

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response as any), {
		itemData: { item: i },
	});
}
