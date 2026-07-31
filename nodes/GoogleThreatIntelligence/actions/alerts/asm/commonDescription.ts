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

export const rAsmProjectId: INodeProperties = {
	displayName: 'ASM Project ID',
	name: 'asmProjectId',
	type: 'string',
	default: '',
	placeholder: 'e.g. 25547',
	// Leaving this blank does not error - it silently queries a different ASM project. See
	// helpers/utils.ts getAsmExtraHeaders.
	description: 'The ASM Project ID sent in the PROJECT-ID header for this operation',
};
