import type { INodeProperties } from 'n8n-workflow';

export const rThreatListId: INodeProperties = {
	displayName: 'Threat List ID',
	name: 'threatListId',
	type: 'options',
	required: true,
	default: 'malware',
	description: 'The threat list category to retrieve',
	options: [
		{ name: 'Cryptominers', value: 'cryptominer' },
		{ name: 'Daily Top Trending', value: 'trending' },
		{ name: 'First Stage Delivery Vectors', value: 'first-stage-delivery-vectors' },
		{ name: 'Infostealers', value: 'infostealer' },
		{ name: 'Internet of Things (IoT)', value: 'iot' },
		{ name: 'Linux', value: 'linux' },
		{ name: 'Malicious Network Infrastructure', value: 'malicious-network-infrastructure' },
		{ name: 'Malware', value: 'malware' },
		{ name: 'Mobile', value: 'mobile' },
		{ name: 'OS X', value: 'osx' },
		{ name: 'Phishing', value: 'phishing' },
		{ name: 'Ransomware', value: 'ransomware' },
		{ name: 'Threat Actor', value: 'threat-actor' },
		{ name: 'Vulnerability Weaponization', value: 'vulnerability-weaponization' },
	],
};

export const threatListAdditionalFieldOptions: INodeProperties[] = [
	{
		displayName: 'Format',
		name: 'format',
		type: 'options',
		default: 'json',
		description: 'Export format for threat list IoCs',
		options: [
			{ name: 'CSV', value: 'csv' },
			{ name: 'JSON', value: 'json' },
			{ name: 'MISP', value: 'misp' },
			{ name: 'STIX', value: 'stix' },
			{ name: 'STIX Sentinel', value: 'stix-sentinel' },
		],
	},
	{
		displayName: 'IoC Type Filter',
		name: 'iocType',
		type: 'string',
		default: '',
		placeholder: 'e.g. file or file,url,domain,ip_address',
		description: 'Filter IoCs by type (file, URL, domain, ip_address or comma-separated list)',
	},
	{
		displayName: 'Threat List Limit',
		name: 'threatListLimit',
		type: 'number',
		default: 2000,
		typeOptions: { minValue: 1, maxValue: 4000 },
		description: 'Maximum number of IoCs to retrieve (max 4000)',
	},
	{
		displayName: 'Threat List Query Filter',
		name: 'queryFilter',
		type: 'string',
		default: '',
		placeholder: 'e.g. gti_score:50+ positives:2+ has:malware_families',
		description:
			'Search modifiers for extra filtering (e.g. gti_score:50+, positives:2+, has:malware_families, has:campaigns)',
	},
	{
		displayName: 'Cursor',
		name: 'cursor',
		type: 'string',
		default: '',
		description: 'Continue polling from this cursor value',
	},
];

interface ThreatListAdditionalFields {
	format?: string;
	iocType?: string;
	threatListLimit?: number;
	queryFilter?: string;
	cursor?: string;
}

/** Shared response handling for Get Latest / Get Hourly Threat List (identical apart from the endpoint). */
export function buildThreatListQs(additionalFields: ThreatListAdditionalFields): Record<string, string | number> {
	const qs: Record<string, string | number> = {};
	if (additionalFields.format && additionalFields.format !== 'json') qs.format = additionalFields.format;
	if (additionalFields.iocType?.trim()) qs.type = additionalFields.iocType.trim();
	if (additionalFields.threatListLimit) qs.limit = additionalFields.threatListLimit;
	if (additionalFields.queryFilter?.trim()) qs.query = additionalFields.queryFilter.trim();
	if (additionalFields.cursor?.trim()) qs.cursor = additionalFields.cursor.trim();
	return qs;
}
