import type { INodeProperties } from 'n8n-workflow';

import * as getAllRsAlerts from './getAllRsAlerts.operation';
import * as getRsAlert from './getRsAlert.operation';
import * as getRsAlertDocument from './getRsAlertDocument.operation';
import * as listRsAlertFindings from './listRsAlertFindings.operation';
import * as getRsAlertFinding from './getRsAlertFinding.operation';
import * as updateRsAlertStatus from './updateRsAlertStatus.operation';

export {
	getAllRsAlerts,
	getRsAlert,
	getRsAlertDocument,
	listRsAlertFindings,
	getRsAlertFinding,
	updateRsAlertStatus,
};

export const resource: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['rsAlert'],
			},
		},
		options: [
			{
				name: 'Get All RS Alerts',
				value: 'getAllRsAlerts',
				description: 'List all RS alerts for a Google Cloud project',
				action: 'Get all RS alerts',
			},
			{
				name: 'Get RS Alert',
				value: 'getRsAlert',
				description: 'Retrieve a specific RS alert by ID or name',
				action: 'Get RS alert',
			},
			{
				name: 'Get RS Alert Document',
				value: 'getRsAlertDocument',
				description: 'Retrieve a specific document attached to an RS alert',
				action: 'Get RS alert document',
			},
			{
				name: 'Get RS Alert Finding',
				value: 'getRsAlertFinding',
				description: 'Retrieve a specific RS security finding by ID',
				action: 'Get RS alert finding',
			},
			{
				name: 'List RS Alert Findings',
				value: 'listRsAlertFindings',
				description: 'List all RS security findings for a Google Cloud project',
				action: 'List RS alert findings',
			},
			{
				name: 'Update RS Alert Status',
				value: 'updateRsAlertStatus',
				description: 'Update the triage/resolution status of an RS alert',
				action: 'Update RS alert status',
			},
		],
		default: 'getAllRsAlerts',
	},
	...getAllRsAlerts.description,
	...getRsAlert.description,
	...getRsAlertDocument.description,
	...listRsAlertFindings.description,
	...getRsAlertFinding.description,
	...updateRsAlertStatus.description,
];
