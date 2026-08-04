import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { Resource } from '../../../interfaces';

const properties: INodeProperties[] = [];

const displayOptions = {
	show: {
		resource: ['asm'],
		operation: ['getAsmProjects'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const response = (await apiRequest.call(
		this,
		{ method: 'GET', endpoint: '/asm/projects' },
		Resource.ASM,
	)) as { result?: unknown[]; data?: unknown[] };

	// Response: { result: [...] }
	const items = (response.result ?? response.data ?? []) as IDataObject[];

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(items), {
		itemData: { item: i },
	});
}
