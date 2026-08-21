import type { INodeProperties } from 'n8n-workflow';

export const rIssueId: INodeProperties = {
	displayName: 'Issue ID',
	name: 'issueId',
	type: 'string',
	required: true,
	default: '',
	placeholder: 'e.g. 2e0134b5b346a5d0a9d5ee0efe7dfb69dfcc5c1cf65a6df63568f85dc587a120',
	description: 'The ASM alert/issue identifier (UUID or hash ID)',
};

const asmProjectModes: NonNullable<INodeProperties['modes']> = [
	{
		displayName: 'From List',
		name: 'list',
		type: 'list',
		typeOptions: {
			searchListMethod: 'searchAsmProjects',
			searchable: false,
		},
	},
	{
		displayName: 'ID',
		name: 'id',
		type: 'string',
		placeholder: 'e.g. 25547',
	},
];

export const rAsmProjectId: INodeProperties = {
	displayName: 'ASM Project',
	name: 'asmProjectId',
	type: 'resourceLocator',
	default: { mode: 'list', value: '' },
	description: 'The ASM Project ID sent in the PROJECT-ID header for this operation',
	modes: asmProjectModes,
};

export const rAsmProjectIdListOnly: INodeProperties = {
	...rAsmProjectId,
	modes: [asmProjectModes[0]],
};
