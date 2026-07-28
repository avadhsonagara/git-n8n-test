import type { INodeProperties } from 'n8n-workflow';

export const rUrlValue: INodeProperties = {
	displayName: 'URL',
	name: 'urlValue',
	type: 'string',
	required: true,
	default: '',
	placeholder: 'https://example.com',
	description: 'Full URL for private scanning or looking up a private report',
};

export const rXTool: INodeProperties = {
	displayName: 'Custom X-Tool Name',
	name: 'xTool',
	type: 'string',
	default: '',
	placeholder: 'my-custom-tool',
	description:
		'Custom tool identifier sent in x-tool header (required to include gti_assessment in report JSON responses)',
};

export const rRetentionPeriodDays: INodeProperties = {
	displayName: 'Retention Period (Days)',
	name: 'retentionPeriodDays',
	type: 'number',
	default: 30,
	description: 'Number of days to retain private scan results',
};

export const rStorageRegion: INodeProperties = {
	displayName: 'Storage Region',
	name: 'storageRegion',
	type: 'options',
	default: 'US',
	options: [
		{ name: 'Asia (ASIA)', value: 'ASIA' },
		{ name: 'Europe (EU)', value: 'EU' },
		{ name: 'United States (US)', value: 'US' },
	],
	description: 'Geographical region to store private analysis results',
};

export const rInteractionSandbox: INodeProperties = {
	displayName: 'Interaction Sandbox',
	name: 'interactionSandbox',
	type: 'string',
	default: '',
	description: 'Environment for interactive analysis',
};

export const rInteractionTimeout: INodeProperties = {
	displayName: 'Interaction Timeout (Seconds)',
	name: 'interactionTimeout',
	type: 'number',
	default: 60,
	description: 'Timeout for interactive analysis session',
};
