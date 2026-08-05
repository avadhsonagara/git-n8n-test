import type {
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeExecutionData,
	INodeListSearchResult,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';

import { router } from './actions/router';
import { apiRequest } from './transport';

import { resource as iocEnrichment } from './actions/ioc/iocEnrichment/IocEnrichment.resource';
import { resource as vulnerability } from './actions/vulnerability/Vulnerability.resource';
import { resource as asm } from './actions/alerts/asm/Asm.resource';
import { resource as dtm } from './actions/alerts/dtm/Dtm.resource';
import { resource as publicScanning } from './actions/fileScanning/publicScanning/PublicScanning.resource';
import { resource as privateScanning } from './actions/fileScanning/privateScanning/PrivateScanning.resource';
import { resource as feedIngestion } from './actions/ioc/feedIngestion/FeedIngestion.resource';
import { resource as rsAlert } from './actions/alerts/rsAlert/RsAlert.resource';

import { Resource } from './interfaces';

export class GoogleThreatIntelligence implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Google Threat Intelligence',
		name: 'googleThreatIntelligence',
		icon: 'file:gti.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["resource"] + ": " + $parameter["operation"]}}',
		description:
			'Interact with Google Threat Intelligence (VirusTotal Enterprise) for IOC enrichment, scanning, threat lists, ASM, DTM, and RS alerts.',
		defaults: {
			name: 'Google Threat Intelligence',
		},
		usableAsTool: true,

		inputs: ['main'],
		outputs: ['main'],

		credentials: [
			{
				name: 'googleThreatIntelligenceApi',
				required: true,
			},
		],

		requestDefaults: {
			headers: {
				Accept: 'application/json',
				'Content-Type': 'application/json',
			},
		},

		properties: [
			{
				displayName: 'Resource',
				name: 'resource',
				type: 'options',
				default: 'iocEnrichment',
				noDataExpression: true,
				options: [
					{ name: 'ASM', value: Resource.ASM, description: 'Attack Surface Management alerts and issues' },
					{ name: 'DTM', value: Resource.DTM, description: 'Digital Threat Monitoring alerts' },
					{
						name: 'Feed Ingestion',
						value: Resource.FeedIngestion,
						description: 'IOC notification stream and pre-built threat lists',
					},
					{
						name: 'IOC Enrichment',
						value: Resource.IocEnrichment,
						description: 'Look up IP, domain, URL, and file threat reports',
					},
					{
						name: 'Private Scanning',
						value: Resource.PrivateScanning,
						description: 'Submit private files and URLs for scanning (Enterprise)',
					},
					{
						name: 'Public Scanning',
						value: Resource.PublicScanning,
						description: 'Submit public files and URLs for scanning',
					},
					{
						name: 'RS Alert',
						value: Resource.RsAlert,
						description: 'Manage Google Threat Intelligence security alerts and findings',
					},
					{
						name: 'Vulnerability',
						value: Resource.Vulnerability,
						description: 'List and retrieve vulnerability collections',
					},
				],
			},

			...iocEnrichment,
			...vulnerability,
			...asm,
			...dtm,
			...publicScanning,
			...privateScanning,
			...feedIngestion,
			...rsAlert,
		],
	};

	methods = {
		listSearch: {
			async searchAsmProjects(this: ILoadOptionsFunctions): Promise<INodeListSearchResult> {
				// Each project is { id: number, name: string, ... }.
				const response = (await apiRequest.call(
					this,
					{ method: 'GET', endpoint: '/asm/projects' },
					Resource.ASM,
				)) as { result?: Array<{ id: number; name: string }> };

				const items = response.result ?? [];

				return {
					results: items.map((p) => ({ name: p.name, value: String(p.id) })),
				};
			},
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		return await router.call(this);
	}
}
