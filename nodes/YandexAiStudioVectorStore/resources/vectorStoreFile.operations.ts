import type { IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import type OpenAI from 'openai';
import { toFile } from 'openai';
import type { IOperationContext, OperationResult } from '../types';
import { PARAMS, VECTOR_STORE_FILE_OPERATIONS } from '../types';
import { buildChunkingStrategy } from '../GenericFunctions';

/**
 * Execute a vector store file operation based on the operation type
 */
export async function executeVectorStoreFileOperation(
	context: IOperationContext,
	operation: string,
): Promise<OperationResult> {
	const { executeFunctions, client, itemIndex } = context;

	switch (operation) {
		case VECTOR_STORE_FILE_OPERATIONS.CREATE:
			return await createVectorStoreFile(executeFunctions, client, itemIndex);
		case VECTOR_STORE_FILE_OPERATIONS.UPLOAD:
			return await uploadVectorStoreFile(executeFunctions, client, itemIndex);
		case VECTOR_STORE_FILE_OPERATIONS.GET:
			return await getVectorStoreFile(executeFunctions, client, itemIndex);
		case VECTOR_STORE_FILE_OPERATIONS.UPDATE:
			return await updateVectorStoreFile(executeFunctions, client, itemIndex);
		case VECTOR_STORE_FILE_OPERATIONS.DELETE:
			return await deleteVectorStoreFile(executeFunctions, client, itemIndex);
		case VECTOR_STORE_FILE_OPERATIONS.LIST:
			return await listVectorStoreFiles(executeFunctions, client, itemIndex);
		default:
			throw new NodeOperationError(
				executeFunctions.getNode(),
				`Unknown vector store file operation: ${operation}`,
			);
	}
}

/**
 * Add existing file to vector store
 */
async function createVectorStoreFile(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const vectorStoreId = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_ID, i, '', {
		extractValue: true,
	}) as string;
	const fileId = executeFunctions.getNodeParameter(PARAMS.FILE_ID, i) as string;
	const additionalFields = executeFunctions.getNodeParameter(
		PARAMS.ADDITIONAL_FIELDS,
		i,
		{},
	) as any;

	const body: any = {
		file_id: fileId,
	};

	if (additionalFields.chunkingStrategyType) {
		body.chunking_strategy = buildChunkingStrategy(
			executeFunctions,
			additionalFields.chunkingStrategyType as string,
			additionalFields.maxChunkSizeTokens as number,
			additionalFields.chunkOverlapTokens as number,
		);
	}

	const response = await client.vectorStores.files.createAndPoll(vectorStoreId, body);

	return {
		json: response as any,
		pairedItem: { item: i },
	};
}

/**
 * Upload new file directly to vector store
 */
async function uploadVectorStoreFile(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const vectorStoreId = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_ID, i, '', {
		extractValue: true,
	}) as string;
	const binaryProperty = executeFunctions.getNodeParameter(PARAMS.BINARY_PROPERTY, i) as string;

	// Get binary data
	const binaryData = await executeFunctions.helpers.getBinaryDataBuffer(i, binaryProperty);
	const items = executeFunctions.getInputData();
	const itemBinaryData = items[i].binary?.[binaryProperty];
	const fileName = itemBinaryData?.fileName || 'file';

	// Prepare additional fields
	const additionalFields = executeFunctions.getNodeParameter(
		PARAMS.ADDITIONAL_FIELDS,
		i,
		{},
	) as any;

	const uploadOptions: any = {
		file: await toFile(binaryData, fileName),
	};

	if (additionalFields.chunkingStrategyType) {
		uploadOptions.chunking_strategy = buildChunkingStrategy(
			executeFunctions,
			additionalFields.chunkingStrategyType as string,
			additionalFields.maxChunkSizeTokens as number,
			additionalFields.chunkOverlapTokens as number,
		);
	}

	// Upload file using OpenAI SDK's uploadAndPoll method
	const response = await client.vectorStores.files.uploadAndPoll(
		vectorStoreId,
		uploadOptions,
	);

	return {
		json: response as any,
		pairedItem: { item: i },
	};
}

/**
 * Get vector store file details
 */
async function getVectorStoreFile(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const vectorStoreId = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_ID, i, '', {
		extractValue: true,
	}) as string;
	const fileId = executeFunctions.getNodeParameter(PARAMS.FILE_ID, i) as string;

	const response = await client.vectorStores.files.retrieve(fileId, { vector_store_id: vectorStoreId });

	return {
		json: response as any,
		pairedItem: { item: i },
	};
}

/**
 * Update vector store file attributes
 */
async function updateVectorStoreFile(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const vectorStoreId = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_ID, i, '', {
		extractValue: true,
	}) as string;
	const fileId = executeFunctions.getNodeParameter(PARAMS.FILE_ID, i) as string;
	const attributesStr = executeFunctions.getNodeParameter(PARAMS.ATTRIBUTES, i, '{}') as string;

	// Parse attributes JSON
	let attributes: any = {};
	if (attributesStr && attributesStr.trim() !== '{}') {
		try {
			attributes = JSON.parse(attributesStr);
		} catch (error) {
			throw new NodeOperationError(
				executeFunctions.getNode(),
				`Invalid JSON in attributes: ${(error as Error).message}`,
			);
		}
	}

	// Update file with attributes
	const response = await client.vectorStores.files.update(fileId, {
		vector_store_id: vectorStoreId,
		attributes,
	});

	return {
		json: response as any,
		pairedItem: { item: i },
	};
}

/**
 * Delete file from vector store
 */
async function deleteVectorStoreFile(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const vectorStoreId = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_ID, i, '', {
		extractValue: true,
	}) as string;
	const fileId = executeFunctions.getNodeParameter(PARAMS.FILE_ID, i) as string;

	const response = await client.vectorStores.files.delete(fileId, { vector_store_id: vectorStoreId });

	return {
		json: { success: true, ...response } as any,
		pairedItem: { item: i },
	};
}

/**
 * List files in vector store
 */
async function listVectorStoreFiles(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData[]> {
	const vectorStoreId = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_ID, i, '', {
		extractValue: true,
	}) as string;
	const returnAll = executeFunctions.getNodeParameter(PARAMS.RETURN_ALL, i, false) as boolean;
	const limit = returnAll
		? 100
		: (executeFunctions.getNodeParameter(PARAMS.LIMIT, i, 50) as number);

	const response = await client.vectorStores.files.list(vectorStoreId, { limit });

	const files = response.data || [];

	return files.map((file: any) => ({
		json: file,
		pairedItem: { item: i },
	}));
}
