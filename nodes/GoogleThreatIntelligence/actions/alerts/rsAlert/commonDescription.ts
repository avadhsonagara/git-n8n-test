import type { INodeProperties } from 'n8n-workflow';

export const rAlertId: INodeProperties = {
	displayName: 'Alert ID / Name',
	name: 'alertId',
	type: 'string',
	required: true,
	default: '',
	placeholder: 'e.g. alert-12345 or projects/my-project/alerts/12345',
	description: 'The RS alert identifier or resource name (projects/{project}/alerts/{alert})',
};

export const rFilter: INodeProperties = {
	displayName: 'Filter',
	name: 'filter',
	type: 'string',
	default: '',
	placeholder: 'e.g. state = "NEW" OR state = "TRIAGED"',
	description: 'Filter expression (e.g. state = "NEW", audit.create_time >= "2026-04-03T00:00:00Z")',
};

// The API's own per-request page-size ceiling - not a user-facing cap. Every call requests this
// many (or fewer, on the final trimmed call), regardless of how high Limit is set.
export const RS_PAGE_SIZE_MAX = 100;

export const rLimit: INodeProperties = {
	displayName: 'Limit',
	name: 'limit',
	type: 'number',
	default: RS_PAGE_SIZE_MAX,
	typeOptions: { minValue: 1 },
	description:
		'Max number of items to return in total. Automatically fetches multiple pages behind the scenes if needed - a higher value means more sequential API calls, which take longer and are more likely to hit rate limiting. Ignored when Return All is on.',
	displayOptions: {
		show: {
			returnAll: [false],
		},
	},
};

/** Builds a /projects/{projectId}/... endpoint path shared by every rsAlert operation. */
export function rsAlertPath(projectId: string, suffix: string): string {
	return `/projects/${projectId}/${suffix}`;
}
