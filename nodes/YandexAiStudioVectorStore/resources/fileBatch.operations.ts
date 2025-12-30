import type { IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import type OpenAI from 'openai';
import type { IOperationContext, OperationResult } from '../types';
import { FILE_BATCH_OPERATIONS, PARAMS } from '../types';
import { buildChunkingStrategy } from '../GenericFunctions';

/**
 * Execute a file batch operation based on the operation type
 */
export async function executeFileBatchOperation(
	context: IOperationContext,
	operation: string,
): Promise<OperationResult> {
	const { executeFunctions, client, itemIndex } = context;

	switch (operation) {
		case FILE_BATCH_OPERATIONS.CREATE:
			return await createFileBatch(executeFunctions, client, itemIndex);
		case FILE_BATCH_OPERATIONS.GET:
			return await getFileBatch(executeFunctions, client, itemIndex);
		case FILE_BATCH_OPERATIONS.CANCEL:
			return await cancelFileBatch(executeFunctions, client, itemIndex);
		default:
			throw new NodeOperationError(
				executeFunctions.getNode(),
				`Unknown file batch operation: ${operation}`,
			);
	}
}

/**
 * Create a batch of files
 */
async function createFileBatch(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const vectorStoreId = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_ID, i, '', {
		extractValue: true,
	}) as string;
	const filesConfig = executeFunctions.getNodeParameter(PARAMS.FILES_CONFIG, i, {}) as any;

	const fileItems = filesConfig.file || [];
	const fileIds = fileItems.map((item: any) => item.fileId);

	const body: any = {
		file_ids: fileIds,
	};

	// Use chunking strategy from first file if provided
	if (fileItems[0]?.chunkingStrategyType) {
		body.chunking_strategy = buildChunkingStrategy(
			executeFunctions,
			fileItems[0].chunkingStrategyType as string,
			fileItems[0].maxChunkSizeTokens as number,
			fileItems[0].chunkOverlapTokens as number,
		);
	}

	const response = await client.vectorStores.fileBatches.createAndPoll(vectorStoreId, body);

	return {
		json: response as any,
		pairedItem: { item: i },
	};
}

/**
 * Get file batch details
 */
async function getFileBatch(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const vectorStoreId = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_ID, i, '', {
		extractValue: true,
	}) as string;
	const batchId = executeFunctions.getNodeParameter(PARAMS.BATCH_ID, i) as string;

	const response = await client.vectorStores.fileBatches.retrieve(batchId, { vector_store_id: vectorStoreId });

	return {
		json: response as any,
		pairedItem: { item: i },
	};
}

/**
 * Cancel file batch processing
 */
async function cancelFileBatch(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const vectorStoreId = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_ID, i, '', {
		extractValue: true,
	}) as string;
	const batchId = executeFunctions.getNodeParameter(PARAMS.BATCH_ID, i) as string;

	const response = await client.vectorStores.fileBatches.cancel(batchId, { vector_store_id: vectorStoreId });

	return {
		json: response as any,
		pairedItem: { item: i },
	};
}

