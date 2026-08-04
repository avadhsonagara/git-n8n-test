import type { INodeProperties } from 'n8n-workflow';

import * as getHourlyThreatList from './getHourlyThreatList.operation';
import * as getIocStream from './getIocStream.operation';
import * as getLatestThreatList from './getLatestThreatList.operation';

export { getHourlyThreatList, getIocStream, getLatestThreatList };

export const resource: INodeProperties[] = [
	{
		displayName: 'Operation',
		name: 'operation',
		type: 'options',
		noDataExpression: true,
		displayOptions: {
			show: {
				resource: ['feedIngestion'],
			},
		},
		options: [
			{
				name: 'Get an Hourly Threat List',
				value: 'getHourlyThreatList',
				description: 'Retrieve a specific hourly snapshot of a threat list (Enterprise)',
				action: 'Get an Hourly Threat List',
			},
			{
				name: 'Get IOC Stream (Notifications)',
				value: 'getIocStream',
				description: 'Retrieve a stream of IOCs from the GTI IOC Stream feed (Enterprise)',
				action: 'Get IOC Stream (Notifications)',
			},
			{
				name: 'Get the Latest Threat List',
				value: 'getLatestThreatList',
				description: 'Retrieve the latest snapshot of a threat list (Enterprise)',
				action: 'Get the Latest Threat List',
			},
		],
		default: 'getIocStream',
	},
	...getHourlyThreatList.description,
	...getIocStream.description,
	...getLatestThreatList.description,
];
