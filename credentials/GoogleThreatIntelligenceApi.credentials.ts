import { ICredentialType, INodeProperties } from 'n8n-workflow';

export class GoogleThreatIntelligenceApi implements ICredentialType {
  name = 'googleThreatIntelligenceApi';
  displayName = 'Google Threat Intelligence API';
  documentationUrl = 'https://gtidocs.virustotal.com/reference/api-overview';
  icon = 'file:gti.svg' as const;
  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: {
        password: true,
      },
      default: '',
      required: true,
      description: 'Your Google Threat Intelligence (VirusTotal) API key. Find it at https://www.virustotal.com/gui/my-apikey.',
      hint: 'Enterprise API key required for premium endpoints (Alerts, ASM, DTM, IOC Stream, Threat Lists, etc.)',
      placeholder: 'Enter your x-apikey value',
    },
    {
      displayName: 'Project ID',
      name: 'projectId',
      type: 'string',
      default: '',
      description: 'Your organization\'s Google Cloud Project ID assigned by Google Threat Intelligence (e.g. your-project-ID). Required for Alerts, Configurations, and Findings APIs.',
      hint: 'Found in the URL when accessing GTI Alerts (e.g., project=projects/your-project-id) or provided during onboarding.',
      placeholder: 'your-project-ID',
    },
  ];

  authenticate = {
    type: 'generic' as const,
    properties: {
      headers: {
        'x-apikey': '={{$credentials.apiKey}}',
      },
    },
  };

  test = {
    request: {
      baseURL: 'https://www.virustotal.com/api/v3',
      url: '/ip_addresses/8.8.8.8',
      method: 'GET' as const,
    },
  };
}
