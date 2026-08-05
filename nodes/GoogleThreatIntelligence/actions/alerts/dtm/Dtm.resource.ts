import type { INodeProperties } from 'n8n-workflow';

import * as getAllDtmAlerts from './getAllDtmAlerts.operation';
import * as getDtmAlert from './getDtmAlert.operation';
import * as updateDtmAlertStatus from './updateDtmAlertStatus.operation';

export { getAllDtmAlerts, getDtmAlert, updateDtmAlertStatus };

export const resource: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['dtm'],
			},
		},
		options: [
			{
				name: 'Get All DTM Alerts',
				value: 'getAllDtmAlerts',
				description: 'Retrieve all Digital Threat Monitoring alerts for the organization (Enterprise)',
				action: 'Get all DTM alerts',
			},
			{
				name: 'Get DTM Alert',
				value: 'getDtmAlert',
				description: 'Retrieve a single DTM alert by ID (Enterprise)',
				action: 'Get DTM alert',
			},
			{
				name: 'Update DTM Alert Status',
				value: 'updateDtmAlertStatus',
				description: 'Update the status or notes of a DTM alert (Enterprise)',
				action: 'Update DTM alert status',
			},
		],
		default: 'getAllDtmAlerts',
	},
	...getAllDtmAlerts.description,
	...getDtmAlert.description,
	...updateDtmAlertStatus.description,
];
