import type { IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import * as local from './commonDescription';

const properties: INodeProperties[] = [
	local.rThreatListId,
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: local.threatListAdditionalFieldOptions,
	},
];

const displayOptions = {
	show: {
		resource: ['feedIngestion'],
		operation: ['getLatestThreatList'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const threatListId = this.getNodeParameter('threatListId', i) as string;
	const additionalFields = this.getNodeParameter('additionalFields', i, {});

	return local.executeThreatList(this, i, `/threat_lists/${threatListId}/latest`, additionalFields as any);
}
