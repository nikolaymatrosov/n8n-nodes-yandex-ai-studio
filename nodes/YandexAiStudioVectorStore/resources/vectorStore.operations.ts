import type { IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import type OpenAI from 'openai';
import type { IOperationContext, OperationResult } from '../types';
import { VECTOR_STORE_OPERATIONS, PARAMS } from '../types';

/**
 * Execute a vector store operation based on the operation type
 */
export async function executeVectorStoreOperation(
	context: IOperationContext,
	operation: string,
): Promise<OperationResult> {
	const { executeFunctions, client, itemIndex } = context;

	switch (operation) {
		case VECTOR_STORE_OPERATIONS.CREATE:
			return await createVectorStore(executeFunctions, client, itemIndex);
		case VECTOR_STORE_OPERATIONS.GET:
			return await getVectorStore(executeFunctions, client, itemIndex);
		case VECTOR_STORE_OPERATIONS.UPDATE:
			return await updateVectorStore(executeFunctions, client, itemIndex);
		case VECTOR_STORE_OPERATIONS.DELETE:
			return await deleteVectorStore(executeFunctions, client, itemIndex);
		case VECTOR_STORE_OPERATIONS.LIST:
			return await listVectorStores(executeFunctions, client, itemIndex);
		default:
			throw new NodeOperationError(
				executeFunctions.getNode(),
				`Unknown vector store operation: ${operation}`,
			);
	}
}

/**
 * Create a new vector store
 */
async function createVectorStore(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const name = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_NAME, i) as string;
	const additionalFields = executeFunctions.getNodeParameter(
		PARAMS.ADDITIONAL_FIELDS,
		i,
		{},
	) as any;

	const body: any = { name };

	if (additionalFields.fileIds) {
		body.file_ids = additionalFields.fileIds.split(',').map((id: string) => id.trim());
	}

	if (additionalFields.expiresAfter) {
		body.expires_after = JSON.parse(additionalFields.expiresAfter);
	}

	const response = await client.vectorStores.create(body);

	return {
		json: response as any,
		pairedItem: { item: i },
	};
}

/**
 * Get vector store details
 */
async function getVectorStore(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const vectorStoreId = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_ID, i, '', {
		extractValue: true,
	}) as string;

	const response = await client.vectorStores.retrieve(vectorStoreId);

	return {
		json: response as any,
		pairedItem: { item: i },
	};
}

/**
 * Update vector store properties
 */
async function updateVectorStore(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const vectorStoreId = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_ID, i, '', {
		extractValue: true,
	}) as string;
	const updateFields = executeFunctions.getNodeParameter(PARAMS.UPDATE_FIELDS, i, {}) as any;

	const body: any = {};

	if (updateFields.name) {
		body.name = updateFields.name;
	}

	if (updateFields.expiresAfter) {
		body.expires_after = JSON.parse(updateFields.expiresAfter);
	}

	if (updateFields.metadata) {
		body.metadata = JSON.parse(updateFields.metadata);
	}

	const response = await client.vectorStores.update(vectorStoreId, body);

	return {
		json: response as any,
		pairedItem: { item: i },
	};
}

/**
 * Delete a vector store
 */
async function deleteVectorStore(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const vectorStoreId = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_ID, i, '', {
		extractValue: true,
	}) as string;

	const response = await client.vectorStores.delete(vectorStoreId);

	return {
		json: { success: true, ...response } as any,
		pairedItem: { item: i },
	};
}

/**
 * List all vector stores
 */
async function listVectorStores(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData[]> {
	const returnAll = executeFunctions.getNodeParameter(PARAMS.RETURN_ALL, i, false) as boolean;
	const limit = returnAll
		? 100
		: (executeFunctions.getNodeParameter(PARAMS.LIMIT, i, 50) as number);

	const response = await client.vectorStores.list({ limit });

	const vectorStores = response.data || [];

	return vectorStores.map((store: any) => ({
		json: store,
		pairedItem: { item: i },
	}));
}
