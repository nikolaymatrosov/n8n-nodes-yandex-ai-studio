import type { IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import type OpenAI from 'openai';
import { toFile } from 'openai';
import type { IOperationContext, OperationResult } from '../types';
import { FILE_OPERATIONS, PARAMS } from '../types';

/**
 * Execute a file operation based on the operation type
 */
export async function executeFileOperation(
	context: IOperationContext,
	operation: string,
): Promise<OperationResult> {
	const { executeFunctions, client, itemIndex } = context;

	switch (operation) {
		case FILE_OPERATIONS.UPLOAD:
			return await uploadFile(executeFunctions, client, itemIndex);
		case FILE_OPERATIONS.GET:
			return await getFile(executeFunctions, client, itemIndex);
		case FILE_OPERATIONS.DELETE:
			return await deleteFile(executeFunctions, client, itemIndex);
		case FILE_OPERATIONS.LIST:
			return await listFiles(executeFunctions, client, itemIndex);
		default:
			throw new NodeOperationError(
				executeFunctions.getNode(),
				`Unknown file operation: ${operation}`,
			);
	}
}

/**
 * Upload file to Files API
 * This is the first step before adding files to vector stores
 */
async function uploadFile(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const binaryProperty = executeFunctions.getNodeParameter(PARAMS.BINARY_PROPERTY, i) as string;
	const purpose = executeFunctions.getNodeParameter(PARAMS.PURPOSE, i, 'assistants') as OpenAI.Files.FilePurpose;

	// Get binary data
	const binaryData = await executeFunctions.helpers.getBinaryDataBuffer(i, binaryProperty);
	const items = executeFunctions.getInputData();
	const itemBinaryData = items[i].binary?.[binaryProperty];
	const fileName = itemBinaryData?.fileName || 'file';

	// Upload file to Files API (not vector store)
	const response = await client.files.create({
		file: await toFile(binaryData, fileName),
		purpose: purpose,
	});

	return {
		json: response as any,
		pairedItem: { item: i },
	};
}

/**
 * Get file metadata from Files API
 */
async function getFile(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const fileId = executeFunctions.getNodeParameter(PARAMS.FILE_ID, i) as string;

	const response = await client.files.retrieve(fileId);

	return {
		json: response as any,
		pairedItem: { item: i },
	};
}

/**
 * Delete file from Files API
 * WARNING: This removes the file from all vector stores
 */
async function deleteFile(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData> {
	const fileId = executeFunctions.getNodeParameter(PARAMS.FILE_ID, i) as string;

	const response = await client.files.delete(fileId);

	return {
		json: { success: true, ...response } as any,
		pairedItem: { item: i },
	};
}

/**
 * List all files in Files API
 */
async function listFiles(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData[]> {
	const returnAll = executeFunctions.getNodeParameter(PARAMS.RETURN_ALL, i, false) as boolean;
	const limit = returnAll
		? 100
		: (executeFunctions.getNodeParameter(PARAMS.LIMIT, i, 50) as number);

	const additionalFields = executeFunctions.getNodeParameter(
		PARAMS.ADDITIONAL_FIELDS,
		i,
		{},
	) as any;

	const listParams: any = { limit };

	// Optional: Filter by purpose
	if (additionalFields.purpose) {
		listParams.purpose = additionalFields.purpose;
	}

	const response = await client.files.list(listParams);

	const files = response.data || [];

	return files.map((file: any) => ({
		json: file,
		pairedItem: { item: i },
	}));
}
