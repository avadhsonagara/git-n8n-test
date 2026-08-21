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
	placeholder: 'e.g. provider = "urlscan" OR severity_analysis.severity_level = "HIGH"',
	description:
		'Filter expression (e.g. provider = "urlscan", detail.detail_type = "DATA_LEAK", alert = "projects/my-project/alerts/12345"). Findings do not have a "state" field.',
};

// The API's own per-request page-size ceiling. Every call requests up to this many items (or
// fewer, on the final trimmed call), regardless of how high Limit is set.
export const RS_PAGE_SIZE_MAX = 1000;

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
