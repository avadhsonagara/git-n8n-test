import type { INodeProperties } from 'n8n-workflow';

import * as getIpReport from './getIpReport.operation';
import * as getDomainReport from './getDomainReport.operation';
import * as getUrlReport from './getUrlReport.operation';
import * as getFileReport from './getFileReport.operation';

export { getIpReport, getDomainReport, getUrlReport, getFileReport };

export const resource: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['iocEnrichment'],
			},
		},
		options: [
			{
				name: 'Get Domain Report',
				value: 'getDomainReport',
				description: 'Retrieve detailed intelligence report for a domain',
				action: 'Get Domain Report',
			},
			{
				name: 'Get File Report',
				value: 'getFileReport',
				description: 'Retrieve detailed intelligence report for a file by hash (MD5, SHA1, SHA256)',
				action: 'Get File Report',
			},
			{
				name: 'Get IP Report',
				value: 'getIpReport',
				description: 'Retrieve detailed intelligence report for an IP address',
				action: 'Get IP Report',
			},
			{
				name: 'Get URL Report',
				value: 'getUrlReport',
				description: 'Retrieve detailed intelligence report for a URL',
				action: 'Get URL Report',
			},
		],
		default: 'getIpReport',
	},
	...getIpReport.description,
	...getDomainReport.description,
	...getUrlReport.description,
	...getFileReport.description,
];
