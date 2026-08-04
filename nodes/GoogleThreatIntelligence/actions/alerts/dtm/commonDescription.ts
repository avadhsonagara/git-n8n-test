import type { INodeProperties } from 'n8n-workflow';

export const rAlertId: INodeProperties = {
	displayName: 'Alert ID',
	name: 'alertId',
	type: 'string',
	required: true,
	default: '',
	placeholder: 'e.g. c4hu5j8mhcmiku5g7ieg',
	description: 'The DTM alert identifier',
};
