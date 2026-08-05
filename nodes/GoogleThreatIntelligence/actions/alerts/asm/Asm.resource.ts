import type { INodeProperties } from 'n8n-workflow';

import * as getAllAsmAlerts from './getAllAsmAlerts.operation';
import * as getAsmAlert from './getAsmAlert.operation';
import * as updateAsmAlertStatus from './updateAsmAlertStatus.operation';
import * as getAsmProjects from './getAsmProjects.operation';

export { getAllAsmAlerts, getAsmAlert, updateAsmAlertStatus, getAsmProjects };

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
				action: 'Get all ASM alerts',
			},
			{
				name: 'Get ASM Alert',
				value: 'getAsmAlert',
				description: 'Retrieve a single ASM alert/issue detail by ID (Enterprise)',
				action: 'Get ASM alert',
			},
			{
				name: 'Update ASM Alert Status',
				value: 'updateAsmAlertStatus',
				description: 'Update the status of an ASM alert/issue (Enterprise)',
				action: 'Update ASM alert status',
			},
			{
				name: 'Get ASM Projects',
				value: 'getAsmProjects',
				description:
					'Retrieve the list of Attack Surface Management projects accessible to this API key (Enterprise)',
				action: 'Get ASM projects',
			},
		],
		default: 'getAllAsmAlerts',
	},
	...getAllAsmAlerts.description,
	...getAsmAlert.description,
	...updateAsmAlertStatus.description,
	...getAsmProjects.description,
];
