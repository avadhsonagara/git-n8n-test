import type { IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeApiError, NodeOperationError } from 'n8n-workflow';

import type { GtiType } from './node.type';

import * as iocEnrichment from './ioc/iocEnrichment/IocEnrichment.resource';
import * as vulnerability from './vulnerability/Vulnerability.resource';
import * as asm from './alerts/asm/Asm.resource';
import * as dtm from './alerts/dtm/Dtm.resource';
import * as publicScanning from './fileScanning/publicScanning/PublicScanning.resource';
import * as privateScanning from './fileScanning/privateScanning/PrivateScanning.resource';
import * as feedIngestion from './ioc/feedIngestion/FeedIngestion.resource';
import * as rsAlert from './alerts/rsAlert/RsAlert.resource';

export async function router(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
	const items = this.getInputData();
	const returnData: INodeExecutionData[] = [];

	const resource = this.getNodeParameter<GtiType>('resource', 0);
	const operation = this.getNodeParameter('operation', 0);

	const gti = { resource, operation } as GtiType;

	for (let i = 0; i < items.length; i++) {
		try {
			switch (gti.resource) {
				case 'iocEnrichment':
					returnData.push(...(await iocEnrichment[gti.operation].execute.call(this, i)));
					break;
				case 'vulnerability':
					returnData.push(...(await vulnerability[gti.operation].execute.call(this, i)));
					break;
				case 'asm':
					returnData.push(...(await asm[gti.operation].execute.call(this, i)));
					break;
				case 'dtm':
					returnData.push(...(await dtm[gti.operation].execute.call(this, i)));
					break;
				case 'publicScanning':
					returnData.push(...(await publicScanning[gti.operation].execute.call(this, i)));
					break;
				case 'privateScanning':
					returnData.push(...(await privateScanning[gti.operation].execute.call(this, i)));
					break;
				case 'feedIngestion':
					returnData.push(...(await feedIngestion[gti.operation].execute.call(this, i)));
					break;
				case 'rsAlert':
					returnData.push(...(await rsAlert[gti.operation].execute.call(this, i)));
					break;
				default:
					throw new NodeOperationError(this.getNode(), `The resource "${resource}" is not known`, {
						itemIndex: i,
					});
			}
		} catch (error) {
			if (this.continueOnFail()) {
				returnData.push({
					json: { error: error instanceof Error ? error.message : String(error) },
					pairedItem: { item: i },
				});
				continue;
			}

			if (error instanceof NodeApiError || error instanceof NodeOperationError) {
				if (error.context.itemIndex === undefined) error.context.itemIndex = i;
				throw error;
			}
			throw new NodeOperationError(
				this.getNode(),
				error instanceof Error ? error : new Error(String(error)),
				{ itemIndex: i },
			);
		}
	}

	return [returnData];
}
