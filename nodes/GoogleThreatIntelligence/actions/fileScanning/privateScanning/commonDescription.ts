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
	default: 1,
	typeOptions: {
		minValue: 1,
		maxValue: 28,
	},
	description: 'Number of days to retain private scan results (1-28)',
};

export const rStorageRegion: INodeProperties = {
	displayName: 'Storage Region',
	name: 'storageRegion',
	type: 'options',
	default: 'US',
	options: [
		{ name: 'United States (US)', value: 'US' },
		{ name: 'Canada (CA)', value: 'CA' },
		{ name: 'Europe (EU)', value: 'EU' },
		{ name: 'United Kingdom (GB)', value: 'GB' },
	],
	description: 'Geographical region to store private analysis results',
};

export const rInteractionSandbox: INodeProperties = {
	displayName: 'Interaction Sandbox',
	name: 'interactionSandbox',
	type: 'options',
	default: 'cape_win',
	options: [
		{ name: 'CAPE Windows', value: 'cape_win' },
		{ name: 'CAPE Linux', value: 'cape_linux' },
	],
	description: 'Select the sandbox desired for interactive use',
};

// POST /private/urls only documents `cape_win` as a valid interaction_sandbox value (unlike
// POST /private/files, which accepts cape_win or cape_linux) - use this instead of
// rInteractionSandbox for the URL scan operation so the UI can't offer an unsupported value.
export const rInteractionSandboxUrl: INodeProperties = {
	displayName: 'Interaction Sandbox',
	name: 'interactionSandbox',
	type: 'options',
	default: 'cape_win',
	options: [{ name: 'CAPE Windows', value: 'cape_win' }],
	description: 'Select the sandbox desired for interactive use (only CAPE Windows is supported for URL scans)',
};

export const rInteractionTimeout: INodeProperties = {
	displayName: 'Interaction Timeout (Seconds)',
	name: 'interactionTimeout',
	type: 'number',
	default: 60,
	typeOptions: {
		minValue: 60,
		maxValue: 1800,
	},
	description: 'Interaction timeout in seconds, minimum value: 60, maximum: 1800',
};
