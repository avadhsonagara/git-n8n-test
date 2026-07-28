import type { INodeProperties } from 'n8n-workflow';

export const rAlertId: INodeProperties = {
	displayName: 'Alert ID / Name',
	name: 'alertId',
	type: 'string',
	required: true,
	default: '',
	placeholder: 'e.g. alert-12345 or projects/my-project/alerts/12345',
	description: 'The RS alert identifier or resource name (projects/{project}/alerts/{alert})',
};

export const rFilter: INodeProperties = {
	displayName: 'Filter',
	name: 'filter',
	type: 'string',
	default: '',
	placeholder: 'e.g. state = "NEW" OR state = "TRIAGED"',
	description: 'Filter expression (e.g. state = "NEW", audit.create_time >= "2026-04-03T00:00:00Z")',
};

export const rPageSize: INodeProperties = {
	displayName: 'Page Size',
	name: 'pageSize',
	type: 'number',
	default: 100,
	typeOptions: { minValue: 1, maxValue: 1000 },
	description: 'Max number of items to return per page (max 1000)',
};

export const rCursor: INodeProperties = {
	displayName: 'Cursor / Page Token',
	name: 'cursor',
	type: 'string',
	default: '',
	description: 'Page token for fetching subsequent pages',
};
