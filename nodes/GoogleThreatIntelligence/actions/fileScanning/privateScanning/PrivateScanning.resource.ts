import type { INodeProperties } from 'n8n-workflow';

import * as scanPrivateFile from './scanPrivateFile.operation';
import * as scanPrivateUrl from './scanPrivateUrl.operation';
import * as getPrivateAnalysis from './getPrivateAnalysis.operation';
import * as getPrivateFileReport from './getPrivateFileReport.operation';
import * as getPrivateUrlReport from './getPrivateUrlReport.operation';

export { scanPrivateFile, scanPrivateUrl, getPrivateAnalysis, getPrivateFileReport, getPrivateUrlReport };

export const resource: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['privateScanning'],
			},
		},
		options: [
			{
				name: 'Get a Private File Report',
				value: 'getPrivateFileReport',
				description: 'Retrieve a detailed report for a privately scanned file by SHA-256 (Enterprise)',
				action: 'Get a private file report',
			},
			{
				name: 'Get a Private URL Report',
				value: 'getPrivateUrlReport',
				description: 'Retrieve a detailed report for a privately scanned URL (Enterprise)',
				action: 'Get a private URL report',
			},
			{
				name: 'Get a Private URL/File Analysis',
				value: 'getPrivateAnalysis',
				description: 'Retrieve a private URL or file analysis report by ID (Enterprise)',
				action: 'Get a private URL/file analysis',
			},
			{
				name: 'Scan Private File',
				value: 'scanPrivateFile',
				description: 'Upload and scan a file without making results public (Enterprise)',
				action: 'Scan private file',
			},
			{
				name: 'Scan Private URL',
				value: 'scanPrivateUrl',
				description: 'Submit a URL for scanning without making results public (Enterprise)',
				action: 'Scan private URL',
			},
		],
		default: 'scanPrivateFile',
	},
	...scanPrivateFile.description,
	...scanPrivateUrl.description,
	...getPrivateAnalysis.description,
	...getPrivateFileReport.description,
	...getPrivateUrlReport.description,
];
