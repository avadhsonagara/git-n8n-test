import type { INodeProperties } from 'n8n-workflow';

import * as scanFile from './scanFile.operation';
import * as scanUrl from './scanUrl.operation';
import * as getAnalysis from './getAnalysis.operation';

export { scanFile, scanUrl, getAnalysis };

export const resource: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['publicScanning'],
			},
		},
		options: [
			{
				name: 'Get a URL/File Analysis',
				value: 'getAnalysis',
				description: 'Retrieve a public URL or file analysis report by ID',
				action: 'Get a URL/file analysis',
			},
			{
				name: 'Scan File',
				value: 'scanFile',
				description: 'Upload and scan a file (public)',
				action: 'Scan file',
			},
			{
				name: 'Scan URL',
				value: 'scanUrl',
				description: 'Submit a URL for scanning (public)',
				action: 'Scan URL',
			},
		],
		default: 'scanFile',
	},
	...scanFile.description,
	...scanUrl.description,
	...getAnalysis.description,
];
