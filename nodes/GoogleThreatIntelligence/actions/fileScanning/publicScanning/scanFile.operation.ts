import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { NodeOperationError, updateDisplayOptions } from 'n8n-workflow';

import { uploadFile } from '../../../transport';
import { utils } from '../../../helpers';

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
		resource: ['publicScanning'],
		operation: ['scanFile'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const additionalFields = this.getNodeParameter('additionalFields', i, {}) as { password?: string };
	const binaryPropertyName = this.getNodeParameter('binaryPropertyName', i) as string;
	const { buffer, fileName } = await utils.readBinaryData(this, i, binaryPropertyName);
	if (!buffer || buffer.length === 0) {
		throw new NodeOperationError(this.getNode(), 'Binary data is empty or missing.', { itemIndex: i });
	}

	const response = await uploadFile.call(this, buffer, fileName, false, i, additionalFields.password?.trim());
	const result = utils.unwrapJsonApiData(response as unknown as IDataObject);

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(result), {
		itemData: { item: i },
	});
}
