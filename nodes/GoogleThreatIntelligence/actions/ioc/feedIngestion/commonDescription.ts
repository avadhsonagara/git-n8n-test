import type { IDataObject, IExecuteFunctions, INodeExecutionData, INodeProperties } from 'n8n-workflow';

import { apiRequest } from '../../../transport';
import { utils } from '../../../helpers';
import { Resource } from '../../../interfaces';

export const rThreatListSimplify: INodeProperties = {
	displayName: 'Simplify',
	name: 'simplify',
	type: 'boolean',
	default: false,
	description:
		'Whether to return a simplified version of the response instead of the raw data. Only applies when Format is JSON (the default) - ignored for CSV/MISP/STIX/STIX Sentinel formats, which return raw, unstructured export data.',
};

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

export const rThreatListLimit: INodeProperties = {
	displayName: 'Threat List Limit',
	name: 'threatListLimit',
	type: 'number',
	default: 4000,
	typeOptions: { minValue: 1, maxValue: 4000 },
	description: 'Maximum number of IoCs to retrieve (max 4000)',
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
		type: 'multiOptions',
		default: [],
		description: 'Filter IoCs by type',
		options: [
			{ name: 'File', value: 'file' },
			{ name: 'URL', value: 'url' },
			{ name: 'Domain', value: 'domain' },
			{ name: 'IP Address', value: 'ip_address' },
		],
	},
	{
		displayName: 'Threat List Query Filter',
		name: 'queryFilter',
		type: 'string',
		default: '',
		placeholder: 'e.g. gti_score:50+ positives:2+ has:malware_families',
		description:
			'Search modifiers for extra filtering, space- or "and"-separated (e.g. gti_score:50+, positives:2+, has:malware_families, has:campaigns, has:reports, has:threat_actors)',
	},
];

interface ThreatListAdditionalFields {
	format?: string;
	iocType?: string[];
	queryFilter?: string;
}

function buildThreatListQs(
	additionalFields: ThreatListAdditionalFields,
	threatListLimit: number,
): Record<string, string | number> {
	const qs: Record<string, string | number> = {};
	if (additionalFields.format && additionalFields.format !== 'json') qs.format = additionalFields.format;
	if (additionalFields.iocType?.length) qs.type = additionalFields.iocType.join(',');
	if (threatListLimit) qs.limit = threatListLimit;
	if (additionalFields.queryFilter?.trim()) qs.query = additionalFields.queryFilter.trim();
	return qs;
}

/** Shared request + response handling for Get Latest / Get Hourly Threat List. */
export async function executeThreatList(
	context: IExecuteFunctions,
	i: number,
	endpoint: string,
	additionalFields: ThreatListAdditionalFields,
	threatListLimit: number,
	simplify: boolean,
): Promise<INodeExecutionData[]> {
	const qs = buildThreatListQs(additionalFields, threatListLimit);

	const response = (await apiRequest.call(context, { method: 'GET', endpoint, qs }, Resource.FeedIngestion)) as
		| string
		| { iocs: IDataObject[] };

	if (typeof response === 'string' || (qs.format && qs.format !== 'json')) {
		return context.helpers.constructExecutionMetaData(context.helpers.returnJsonArray({ result: response }), {
			itemData: { item: i },
		});
	}

	const items = simplify
		? response.iocs.map((ioc) => utils.simplifyThreatListIoc(ioc))
		: response.iocs.map((ioc) => utils.unwrapJsonApiData(ioc));

	return context.helpers.constructExecutionMetaData(context.helpers.returnJsonArray(items), {
		itemData: { item: i },
	});
}
