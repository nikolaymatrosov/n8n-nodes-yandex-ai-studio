import type {
	IExecuteFunctions,
	ILoadOptionsFunctions,
	INode,
	INodeListSearchResult,
} from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import OpenAI from 'openai';
import { createVectorStoreApiClient } from '../YandexAiStudio/shared/GenericFunctions';
import type { IFileBatch, IVectorStoreFile } from './types';

/**
 * Poll file until completed or failed
 */
export async function pollFileStatus(
	client: OpenAI,
	vectorStoreId: string,
	fileId: string,
	node: INode,
	maxAttempts: number = 60,
	intervalMs: number = 2000,
): Promise<IVectorStoreFile> {
	for (let attempt = 0; attempt < maxAttempts; attempt++) {
		// Wait before each attempt
		await new Promise((resolve) => setTimeout(resolve, intervalMs));

		try {
			const file = (await client.vectorStores.files.retrieve(
				fileId, { vector_store_id: vectorStoreId }
			)) as unknown as IVectorStoreFile;

			if (file.status === 'completed') {
				return file;
			}

			if (file.status === 'failed') {
				throw new NodeOperationError(
					node,
					`File processing failed: ${file.last_error || 'Unknown error'}`,
				);
			}

			if (file.status === 'cancelled') {
				throw new NodeOperationError(node, 'File processing was cancelled');
			}
		} catch (error: any) {
			// Handle 404 errors during polling (file might not be ready yet)
			if (error?.status === 404 || error?.response?.status === 404) {
				// Continue polling, file not yet available
				continue;
			}
			// Re-throw other errors
			throw error;
		}
	}

	throw new NodeOperationError(
		node,
		`File processing timed out after ${(maxAttempts * intervalMs) / 1000} seconds`,
	);
}

/**
 * Poll batch until completed or failed
 */
export async function pollBatchStatus(
	client: OpenAI,
	vectorStoreId: string,
	batchId: string,
	node: INode,
	maxAttempts: number = 60,
	intervalMs: number = 2000,
): Promise<IFileBatch> {
	for (let attempt = 0; attempt < maxAttempts; attempt++) {
		// Wait before each attempt
		await new Promise((resolve) => setTimeout(resolve, intervalMs));

		try {
			const batch = (await client.vectorStores.fileBatches.retrieve(
				batchId, { vector_store_id: vectorStoreId }
			)) as unknown as IFileBatch;

			if (batch.status === 'completed') {
				return batch;
			}

			if (batch.status === 'failed') {
				throw new NodeOperationError(
					node,
					`Batch processing failed. Completed: ${batch.request_counts.completed}, Failed: ${batch.request_counts.failed}`,
				);
			}

			if (batch.status === 'cancelled') {
				throw new NodeOperationError(node, 'Batch processing was cancelled');
			}
		} catch (error: any) {
			// Handle 404 errors during polling (batch might not be ready yet)
			if (error?.status === 404 || error?.response?.status === 404) {
				// Continue polling, batch not yet available
				continue;
			}
			// Re-throw other errors
			throw error;
		}
	}

	throw new NodeOperationError(
		node,
		`Batch processing timed out after ${(maxAttempts * intervalMs) / 1000} seconds`,
	);
}

/**
 * Build chunking strategy object for API request
 * @param executeFunctions - n8n execution functions
 * @param strategyType - 'auto' or 'static'
 * @param maxTokens - Maximum chunk size in tokens (for static strategy)
 * @param overlapTokens - Chunk overlap in tokens (for static strategy)
 * @returns Chunking strategy object or undefined
 */
export function buildChunkingStrategy(
	executeFunctions: IExecuteFunctions,
	strategyType: string | undefined,
	maxTokens?: number,
	overlapTokens?: number,
): any {
	if (!strategyType) {
		return undefined;
	}

	if (strategyType === 'auto') {
		return { type: 'auto' };
	}

	if (strategyType === 'static') {
		const max = maxTokens || 800;
		const overlap = overlapTokens || 400;

		// Validate overlap doesn't exceed half of max
		if (overlap > max / 2) {
			throw new NodeOperationError(
				executeFunctions.getNode(),
				`Chunk overlap (${overlap}) must not exceed half of max chunk size (${max / 2})`,
			);
		}

		return {
			type: 'static',
			static: {
				max_chunk_size_tokens: max,
				chunk_overlap_tokens: overlap,
			},
		};
	}

	return undefined;
}

/**
 * Load vector stores for resource locator
 */
export async function loadVectorStores(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const credentials = await this.getCredentials('yandexOpenAIApi');
	const client = createVectorStoreApiClient(credentials);

	try {
		// Fetch vector stores using OpenAI SDK
		const response = await client.vectorStores.list({ limit: 100 });

		let results = response.data.map((store: any) => ({
			name: `${store.name || 'Unnamed'} (${store.id})`,
			value: store.id,
		}));

		// Apply filter if provided
		if (filter) {
			const filterLower = filter.toLowerCase();
			results = results.filter(
				(item) =>
					item.name.toLowerCase().includes(filterLower) ||
					item.value.toLowerCase().includes(filterLower),
			);
		}

		return { results };
	} catch (error: any) {
		// Extract detailed error information
		const errorMessage = error.message || 'Unknown error';
		const errorStatus = error.status || error.response?.status || 'No status';
		const errorBody = error.error || error.response?.data || error.response?.body || 'No body';

		throw new NodeOperationError(
			this.getNode(),
			`Failed to load vector stores: ${errorStatus} "${errorMessage}". Details: ${JSON.stringify(errorBody)}`,
		);
	}
}
