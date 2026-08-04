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
      hint: 'Enter your GTI Enterprise API key.',
      placeholder: 'Enter your x-apikey value',
    },
    {
      displayName: 'Project ID',
      name: 'projectId',
      type: 'string',
      default: '',
      hint: 'Enter the Project ID for RS Alerts.',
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
