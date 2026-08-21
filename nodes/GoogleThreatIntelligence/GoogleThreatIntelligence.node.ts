import type {
	ICredentialsDecrypted,
	ICredentialTestFunctions,
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INodeCredentialTestResult,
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

const GTI_IDP_TOKEN_URL = 'https://idp.prod.identity.proactive.virustotal.com/realms/master/exchange/api-key';
const GTI_BASE_URL = 'https://threatintelligence.googleapis.com/v1beta';

/**
 * `this.helpers.request` throws a StatusCodeError whose `.message` is the raw
 * `"<statusCode> - <JSON-stringified body>"` dump - this pulls out just the human-readable
 * message the API itself put in that body (IDP's flat `{ error: "..." }` shape, or Google's
 * nested `{ error: { message: "..." } }` shape), falling back to the raw error otherwise.
 */
function extractApiErrorMessage(error: unknown): string {
	const body = (error as { error?: unknown })?.error;
	if (typeof body === 'string') return body;
	if (body && typeof body === 'object') {
		const inner = (body as { error?: unknown }).error;
		if (typeof inner === 'string') return inner;
		if (inner && typeof inner === 'object' && typeof (inner as { message?: unknown }).message === 'string') {
			return (inner as { message: string }).message;
		}
	}
	return (error as Error)?.message || String(error);
}

/**
 * Checks a Project ID against GCP's project ID rules (6-30 chars, lowercase letter start,
 * lowercase alphanumeric/hyphens, no trailing hyphen), returning the specific violation so the
 * credential test can tell the user exactly what to fix instead of a generic "invalid" message.
 */
function validateProjectIdFormat(projectId: string): string | null {
	if (projectId.length < 6 || projectId.length > 30) {
		return 'must be between 6 and 30 characters';
	}
	if (!/^[a-z]/.test(projectId)) {
		return 'must start with a lowercase letter';
	}
	if (projectId.endsWith('-')) {
		return 'cannot end with a hyphen';
	}
	if (!/^[a-z0-9-]+$/.test(projectId)) {
		return 'can only contain lowercase letters, digits, and hyphens';
	}
	return null;
}

/**
 * Validates the API key by exchanging it for a GTI/RS Alert OAuth token - the actual auth flow RS
 * Alert operations depend on - then, only if a Project ID was entered, reuses that token to call
 * the RS Alert list endpoint for that project, which is the only way to actually confirm the
 * Project ID is both valid and accessible to this key.
 */
export async function testGoogleThreatIntelligenceApi(
	this: ICredentialTestFunctions,
	credential: ICredentialsDecrypted,
): Promise<INodeCredentialTestResult> {
	const apiKey = (credential.data?.apiKey as string) || '';
	const projectId = ((credential.data?.projectId as string) || '').trim();

	let accessToken: string | undefined;
	try {
		const tokenResponse = (await this.helpers.request({
			method: 'POST',
			uri: GTI_IDP_TOKEN_URL,
			headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
			body: { api_key: apiKey },
			json: true,
		})) as { access_token?: string };
		accessToken = tokenResponse.access_token;
	} catch (error) {
		return { status: 'Error', message: `API Key check failed: ${extractApiErrorMessage(error)}` };
	}

	if (!accessToken) {
		return { status: 'Error', message: 'API Key check failed: OAuth token exchange returned no access token.' };
	}

	if (!projectId) {
		return { status: 'OK', message: 'API Key is valid.' };
	}

	const formatError = validateProjectIdFormat(projectId);
	if (formatError) {
		return {
			status: 'Error',
			message: `API Key is valid, but Project ID "${projectId}" format is invalid: ${formatError}.`,
		};
	}

	try {
		await this.helpers.request({
			method: 'GET',
			uri: `${GTI_BASE_URL}/projects/${encodeURIComponent(projectId)}/alerts?pageSize=1`,
			headers: {
				Authorization: `Bearer ${accessToken}`,
				'x-goog-user-project': projectId,
				Accept: 'application/json',
			},
			json: true,
		});
	} catch (error) {
		return { status: 'Error', message: `API Key is valid, but the Project ID check failed: ${extractApiErrorMessage(error)}` };
	}

	return { status: 'OK', message: 'API Key and Project ID are both valid.' };
}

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
				testedBy: 'testGoogleThreatIntelligenceApi',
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
		credentialTest: {
			testGoogleThreatIntelligenceApi,
		},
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
