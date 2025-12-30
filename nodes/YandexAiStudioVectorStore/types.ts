import type { IOperationContext, OperationResult } from '../YandexAiStudio/shared/types';

/**
 * Resource constants
 */
export const RESOURCES = {
	VECTOR_STORE: 'vectorStore',
	VECTOR_STORE_FILE: 'vectorStoreFile',
	FILE_BATCH: 'fileBatch',
	SEARCH: 'search',
} as const;

export type Resource = (typeof RESOURCES)[keyof typeof RESOURCES];

/**
 * Vector Store operation constants
 */
export const VECTOR_STORE_OPERATIONS = {
	CREATE: 'vectorStore.create',
	GET: 'vectorStore.get',
	UPDATE: 'vectorStore.update',
	DELETE: 'vectorStore.delete',
	LIST: 'vectorStore.list',
} as const;

export type VectorStoreOperation =
	(typeof VECTOR_STORE_OPERATIONS)[keyof typeof VECTOR_STORE_OPERATIONS];

/**
 * Vector Store File operation constants
 */
export const VECTOR_STORE_FILE_OPERATIONS = {
	CREATE: 'vectorStoreFile.create',
	UPLOAD: 'vectorStoreFile.upload',
	GET: 'vectorStoreFile.get',
	UPDATE: 'vectorStoreFile.update',
	DELETE: 'vectorStoreFile.delete',
	LIST: 'vectorStoreFile.list',
} as const;

export type VectorStoreFileOperation =
	(typeof VECTOR_STORE_FILE_OPERATIONS)[keyof typeof VECTOR_STORE_FILE_OPERATIONS];

/**
 * File Batch operation constants
 */
export const FILE_BATCH_OPERATIONS = {
	CREATE: 'fileBatch.create',
	GET: 'fileBatch.get',
	CANCEL: 'fileBatch.cancel',
} as const;

export type FileBatchOperation =
	(typeof FILE_BATCH_OPERATIONS)[keyof typeof FILE_BATCH_OPERATIONS];

/**
 * Search operation constants
 */
export const SEARCH_OPERATIONS = {
	SEMANTIC_SEARCH: 'search.semanticSearch',
} as const;

export type SearchOperation = (typeof SEARCH_OPERATIONS)[keyof typeof SEARCH_OPERATIONS];

/**
 * Chunking strategy type constants
 */
export const CHUNKING_STRATEGY_TYPES = {
	AUTO: 'auto',
	STATIC: 'static',
} as const;

export type ChunkingStrategyType =
	(typeof CHUNKING_STRATEGY_TYPES)[keyof typeof CHUNKING_STRATEGY_TYPES];

/**
 * Parameter name constants
 * Used with getNodeParameter() to ensure type safety and consistency
 */
export const PARAMS = {
	RESOURCE: 'resource',
	OPERATION: 'operation',

	// Vector Store params
	VECTOR_STORE_ID: 'vectorStoreId',
	VECTOR_STORE_NAME: 'vectorStoreName',
	FILE_IDS: 'fileIds',
	EXPIRES_AFTER: 'expiresAfter',

	// File params
	FILE_ID: 'fileId',
	BINARY_PROPERTY: 'binaryProperty',
	ATTRIBUTES: 'attributes',
	CHUNKING_STRATEGY_TYPE: 'chunkingStrategyType',
	MAX_CHUNK_SIZE_TOKENS: 'maxChunkSizeTokens',
	CHUNK_OVERLAP_TOKENS: 'chunkOverlapTokens',
	PURPOSE: 'purpose',

	// Batch params
	BATCH_ID: 'batchId',
	FILES_CONFIG: 'filesConfig',

	// Search params
	QUERY: 'query',
	MAX_RESULTS: 'maxResults',
	REWRITE_QUERY: 'rewriteQuery',
	ATTRIBUTE_FILTER: 'attributeFilter',
	RANKING_OPTIONS: 'rankingOptions',

	// Common params
	RETURN_ALL: 'returnAll',
	LIMIT: 'limit',
	ADDITIONAL_FIELDS: 'additionalFields',
	UPDATE_FIELDS: 'updateFields',
} as const;

export type ParamName = (typeof PARAMS)[keyof typeof PARAMS];

// Re-export shared types for convenience
export type { IOperationContext, OperationResult };

/**
 * Vector Store object
 */
export interface IVectorStore {
	id: string;
	object: 'vector_store';
	created_at: number;
	name: string;
	usage_bytes: number;
	file_counts: {
		in_progress: number;
		completed: number;
		failed: number;
		cancelled: number;
		total: number;
	};
	expires_after?: {
		anchor: 'last_active_at' | 'created_at';
		days: number;
	};
	status?: string;
	last_active_at?: number;
	metadata?: Record<string, any>;
}

/**
 * Vector Store File object
 */
export interface IVectorStoreFile {
	id: string;
	object: 'vector_store.file';
	created_at: number;
	vector_store_id: string;
	status: 'in_progress' | 'completed' | 'failed' | 'cancelled';
	last_error?: string;
	chunking_strategy?: IChunkingStrategy;
	attributes?: Record<string, any>;
}

/**
 * File Batch object
 */
export interface IFileBatch {
	id: string;
	object: 'vector_store.files.batch';
	created_at: number;
	vector_store_id: string;
	status: 'in_progress' | 'completed' | 'failed' | 'cancelled';
	request_counts: {
		in_progress: number;
		completed: number;
		failed: number;
		cancelled: number;
		total: number;
	};
}

/**
 * Search Results object
 */
export interface ISearchResult {
	object: 'vector_store.search_results.page';
	search_query: string;
	data: ISearchResultItem[];
	has_more: boolean;
	next_page?: string | null;
}

/**
 * Individual search result item
 */
export interface ISearchResultItem {
	file_id: string;
	filename: string;
	score: number;
	attributes?: Record<string, any>;
	content: Array<{
		type: 'text';
		text: string;
	}>;
}

/**
 * Chunking strategy configuration - auto type
 */
export interface IAutoChunkingStrategy {
	type: 'auto';
}

/**
 * Chunking strategy configuration - static type
 */
export interface IStaticChunkingStrategy {
	type: 'static';
	max_chunk_size_tokens: number;
	chunk_overlap_tokens: number;
}

/**
 * Chunking strategy configuration - union type
 */
export type IChunkingStrategy = IAutoChunkingStrategy | IStaticChunkingStrategy;

/**
 * Expiration policy configuration
 */
export interface IExpiresAfter {
	anchor: 'last_active_at' | 'created_at';
	days: number;
}

/**
 * Attribute filter - comparison operators
 */
export interface IAttributeFilterComparison {
	type: 'eq' | 'ne' | 'gt' | 'gte' | 'lt' | 'lte' | 'in' | 'nin';
	key: string;
	value: any;
}

/**
 * Attribute filter - compound operators
 */
export interface IAttributeFilterCompound {
	type: 'and' | 'or';
	filters: Array<IAttributeFilterComparison | IAttributeFilterCompound>;
}

export type IAttributeFilter = IAttributeFilterComparison | IAttributeFilterCompound;

/**
 * Ranking options for search
 */
export interface IRankingOptions {
	ranker?: string;
	score_threshold?: number;
	hybrid_search?: {
		embedding_weight: number;
		text_weight: number;
	};
}
