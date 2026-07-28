import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';
import { updateDisplayOptions } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';
import * as local from './commonDescription';

const properties: INodeProperties[] = [
	local.rIssueId,
	{
		displayName: 'Status',
		name: 'status',
		type: 'options',
		required: true,
		default: 'open_triaged',
		description: 'New status to apply to the ASM alert/issue',
		options: [
			{ name: 'Closed', value: 'closed' },
			{ name: 'Closed (Benign)', value: 'closed_benign' },
			{ name: 'Closed (Duplicate)', value: 'closed_duplicate' },
			{ name: 'Closed (False Positive)', value: 'closed_false_positive' },
			{ name: 'Closed (No Reproduce)', value: 'closed_no_repro' },
			{ name: 'Closed (Out of Scope)', value: 'closed_out_of_scope' },
			{ name: 'Closed (Resolved)', value: 'closed_resolved' },
			{ name: 'Closed (Risk Accepted)', value: 'closed_risk_accepted' },
			{ name: 'Closed (Tracked Externally)', value: 'closed_tracked_externally' },
			{ name: 'Open (In Progress)', value: 'open_in_progress' },
			{ name: 'Open (New)', value: 'open_new' },
			{ name: 'Open (Triaged)', value: 'open_triaged' },
		],
	},
	{
		displayName: 'Additional Fields',
		name: 'additionalFields',
		type: 'collection',
		placeholder: 'Add Field',
		default: {},
		options: [local.rProjectIdOverride],
	},
];

const displayOptions = {
	show: {
		resource: ['asm'],
		operation: ['updateAsmAlertStatus'],
	},
};

export const description = updateDisplayOptions(displayOptions, properties);

export async function execute(this: IExecuteFunctions, i: number): Promise<INodeExecutionData[]> {
	const extraHeaders = await utils.getAsmExtraHeaders(this, i);
	const issueId = (this.getNodeParameter('issueId', i) as string).trim();
	const status = this.getNodeParameter('status', i) as string;

	const response = (await apiRequest.call(
		this,
		{
			method: 'POST',
			endpoint: `/asm/issues/${issueId}/status`,
			body: { status },
			headers: extraHeaders,
		},
		Resource.ASM,
	)) as IDataObject;

	return this.helpers.constructExecutionMetaData(this.helpers.returnJsonArray(response), {
		itemData: { item: i },
	});
}
