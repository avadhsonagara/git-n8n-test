import type { INodeProperties } from 'n8n-workflow';

import * as getAllAsmAlerts from './getAllAsmAlerts.operation';
import * as getAsmAlert from './getAsmAlert.operation';
import * as updateAsmAlertStatus from './updateAsmAlertStatus.operation';

export { getAllAsmAlerts, getAsmAlert, updateAsmAlertStatus };

export const resource: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['asm'],
			},
		},
		options: [
			{
				name: 'Get All ASM Alerts',
				value: 'getAllAsmAlerts',
				description: 'Search and retrieve all Attack Surface Management alerts/issues (Enterprise)',
				action: 'Get All ASM Alerts',
			},
			{
				name: 'Get ASM Alert',
				value: 'getAsmAlert',
				description: 'Retrieve a single ASM alert/issue detail by ID (Enterprise)',
				action: 'Get ASM Alert',
			},
			{
				name: 'Update ASM Alert Status',
				value: 'updateAsmAlertStatus',
				description: 'Update the status of an ASM alert/issue (Enterprise)',
				action: 'Update ASM Alert Status',
			},
		],
		default: 'getAllAsmAlerts',
	},
	...getAllAsmAlerts.description,
	...getAsmAlert.description,
	...updateAsmAlertStatus.description,
];
