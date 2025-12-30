import type {
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';

import { createVectorStoreApiClient } from '../YandexAiStudio/shared/GenericFunctions';
import { loadVectorStores } from './GenericFunctions';
import {
	executeVectorStoreOperation,
	executeVectorStoreFileOperation,
	executeFileBatchOperation,
	executeSearchOperation,
} from './resources';
import {
	RESOURCES,
	VECTOR_STORE_OPERATIONS,
	VECTOR_STORE_FILE_OPERATIONS,
	FILE_BATCH_OPERATIONS,
	SEARCH_OPERATIONS,
	PARAMS,
	CHUNKING_STRATEGY_TYPES,
} from './types';

export class YandexAiStudioVectorStore implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Yandex AI Studio Vector Store',
		name: 'yandexAiStudioVectorStore',
		icon: 'file:store.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: 'Manage vector stores and perform semantic search',
		defaults: {
			name: 'Yandex AI Studio Vector Store',
		},
		inputs: ['main'],
		outputs: ['main'],
		credentials: [
			{
				name: 'yandexCloudGptApi',
				required: true,
			},
		],
		properties: [
			// Resource selector
			{
				displayName: 'Resource',
				name: PARAMS.RESOURCE,
				type: 'options',
				noDataExpression: true,
				default: 'vectorStore',
				options: [
					{
						name: 'Vector Store',
						value: RESOURCES.VECTOR_STORE,
					},
					{
						name: 'Vector Store File',
						value: RESOURCES.VECTOR_STORE_FILE,
					},
					{
						name: 'File Batch',
						value: RESOURCES.FILE_BATCH,
					},
					{
						name: 'Search',
						value: RESOURCES.SEARCH,
					},
				],
			},

			// ==================== Vector Store Operations ====================
			{
				displayName: 'Operation',
				name: PARAMS.OPERATION,
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE],
					},
				},
				default: 'list',
				options: [
					{
						name: 'Create',
						value: VECTOR_STORE_OPERATIONS.CREATE,
						description: 'Create a new vector store',
						action: 'Create vector store',
					},
					{
						name: 'Delete',
						value: VECTOR_STORE_OPERATIONS.DELETE,
						description: 'Delete a vector store',
						action: 'Delete vector store',
					},
					{
						name: 'Get',
						value: VECTOR_STORE_OPERATIONS.GET,
						description: 'Get vector store details',
						action: 'Get vector store',
					},
					{
						name: 'List',
						value: VECTOR_STORE_OPERATIONS.LIST,
						description: 'List all vector stores',
						action: 'List vector stores',
					},
					{
						name: 'Update',
						value: VECTOR_STORE_OPERATIONS.UPDATE,
						description: 'Update vector store properties',
						action: 'Update vector store',
					},
				],
			},

			// Vector Store: Create parameters
			{
				displayName: 'Name',
				name: PARAMS.VECTOR_STORE_NAME,
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE],
						[PARAMS.OPERATION]: [VECTOR_STORE_OPERATIONS.CREATE],
					},
				},
				default: '',
				description: 'The name of the vector store',
			},

			// Vector Store: Get, Update, Delete parameters
			{
				displayName: 'Vector Store',
				name: PARAMS.VECTOR_STORE_ID,
				type: 'resourceLocator',
				default: { mode: 'list', value: '' },
				required: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE],
						[PARAMS.OPERATION]: [
							VECTOR_STORE_OPERATIONS.GET,
							VECTOR_STORE_OPERATIONS.UPDATE,
							VECTOR_STORE_OPERATIONS.DELETE,
						],
					},
				},
				description: 'The vector store to operate on',
				modes: [
					{
						displayName: 'From List',
						name: 'list',
						type: 'list',
						typeOptions: {
							searchListMethod: 'loadVectorStores',
							searchable: true,
						},
					},
					{
						displayName: 'By ID',
						name: 'id',
						type: 'string',
						placeholder: 'e.g., vs_abc123',
					},
				],
			},

			// Vector Store: Update fields
			{
				displayName: 'Update Fields',
				name: PARAMS.UPDATE_FIELDS,
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE],
						[PARAMS.OPERATION]: [VECTOR_STORE_OPERATIONS.UPDATE],
					},
				},
				options: [
					{
						displayName: 'Name',
						name: 'name',
						type: 'string',
						default: '',
						description: 'The new name for the vector store',
					},
					{
						displayName: 'Metadata',
						name: 'metadata',
						type: 'json',
						default: '{}',
						description: 'Metadata as JSON object',
					},
				],
			},

			// Vector Store: Additional fields for create
			{
				displayName: 'Additional Fields',
				name: PARAMS.ADDITIONAL_FIELDS,
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE],
						[PARAMS.OPERATION]: [VECTOR_STORE_OPERATIONS.CREATE],
					},
				},
				options: [
					{
						displayName: 'File IDs',
						name: 'fileIds',
						type: 'string',
						default: '',
						description: 'Comma-separated list of file IDs to add to the vector store',
					},
					{
						displayName: 'Expires After',
						name: 'expiresAfter',
						type: 'json',
						default: '{"anchor": "last_active_at", "days": 7}',
						description: 'Expiration policy as JSON (anchor: last_active_at/created_at, days: number)',
					},
				],
			},

			// Vector Store: List pagination
			{
				displayName: 'Return All',
				name: PARAMS.RETURN_ALL,
				type: 'boolean',
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE],
						[PARAMS.OPERATION]: [VECTOR_STORE_OPERATIONS.LIST],
					},
				},
				default: false,
				description: 'Whether to return all results or only up to a given limit',
			},
			{
				displayName: 'Limit',
				name: PARAMS.LIMIT,
				type: 'number',
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE],
						[PARAMS.OPERATION]: [VECTOR_STORE_OPERATIONS.LIST],
						[PARAMS.RETURN_ALL]: [false],
					},
				},
				typeOptions: {
					minValue: 1,
					maxValue: 100,
				},
				default: 50,
				description: 'Max number of results to return',
			},

			// ==================== Vector Store File Operations ====================
			{
				displayName: 'Operation',
				name: PARAMS.OPERATION,
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE_FILE],
					},
				},
				default: 'list',
				options: [
					{
						name: 'Create',
						value: VECTOR_STORE_FILE_OPERATIONS.CREATE,
						description: 'Add existing file to vector store',
						action: 'Add file to vector store',
					},
					{
						name: 'Delete',
						value: VECTOR_STORE_FILE_OPERATIONS.DELETE,
						description: 'Remove file from vector store',
						action: 'Remove file from vector store',
					},
					{
						name: 'Get',
						value: VECTOR_STORE_FILE_OPERATIONS.GET,
						description: 'Get file details',
						action: 'Get file details',
					},
					{
						name: 'List',
						value: VECTOR_STORE_FILE_OPERATIONS.LIST,
						description: 'List files in vector store',
						action: 'List files',
					},
					{
						name: 'Update',
						value: VECTOR_STORE_FILE_OPERATIONS.UPDATE,
						description: 'Update file attributes',
						action: 'Update file attributes',
					},
					{
						name: 'Upload',
						value: VECTOR_STORE_FILE_OPERATIONS.UPLOAD,
						description: 'Upload new file to vector store',
						action: 'Upload file to vector store',
					},
				],
			},

			// Vector Store File: Vector Store ID (all operations)
			{
				displayName: 'Vector Store',
				name: PARAMS.VECTOR_STORE_ID,
				type: 'resourceLocator',
				default: { mode: 'list', value: '' },
				required: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE_FILE],
					},
				},
				description: 'The vector store containing the file',
				modes: [
					{
						displayName: 'From List',
						name: 'list',
						type: 'list',
						typeOptions: {
							searchListMethod: 'loadVectorStores',
							searchable: true,
						},
					},
					{
						displayName: 'By ID',
						name: 'id',
						type: 'string',
						placeholder: 'e.g., vs_abc123',
					},
				],
			},

			// Vector Store File: File ID (for create, get, update, delete)
			{
				displayName: 'File ID',
				name: PARAMS.FILE_ID,
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE_FILE],
						[PARAMS.OPERATION]: [
							VECTOR_STORE_FILE_OPERATIONS.CREATE,
							VECTOR_STORE_FILE_OPERATIONS.GET,
							VECTOR_STORE_FILE_OPERATIONS.UPDATE,
							VECTOR_STORE_FILE_OPERATIONS.DELETE,
						],
					},
				},
				default: '',
				description: 'The ID of the file',
			},

			// Vector Store File: Binary Property (for upload)
			{
				displayName: 'Binary Property',
				name: PARAMS.BINARY_PROPERTY,
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE_FILE],
						[PARAMS.OPERATION]: [VECTOR_STORE_FILE_OPERATIONS.UPLOAD],
					},
				},
				default: 'data',
				description: 'Name of the binary property containing the file to upload',
			},

			// Vector Store File: Attributes (for update)
			{
				displayName: 'Attributes',
				name: PARAMS.ATTRIBUTES,
				type: 'json',
				default: '{}',
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE_FILE],
						[PARAMS.OPERATION]: [VECTOR_STORE_FILE_OPERATIONS.UPDATE],
					},
				},
				description: 'File attributes as JSON object (e.g., {"category": "support", "priority": "high"})',
			},

			// Vector Store File: Additional fields
			{
				displayName: 'Additional Fields',
				name: PARAMS.ADDITIONAL_FIELDS,
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE_FILE],
						[PARAMS.OPERATION]: [
							VECTOR_STORE_FILE_OPERATIONS.CREATE,
							VECTOR_STORE_FILE_OPERATIONS.UPLOAD,
						],
					},
				},
				options: [
					{
						displayName: 'Chunking Strategy',
						name: PARAMS.CHUNKING_STRATEGY_TYPE,
						type: 'options',
						default: 'auto',
						description: 'Strategy for splitting files into chunks',
						options: [
							{
								name: 'Auto',
								value: CHUNKING_STRATEGY_TYPES.AUTO,
								description: 'Use default chunking (800 token chunks with 400 token overlap)',
							},
							{
								name: 'Static',
								value: CHUNKING_STRATEGY_TYPES.STATIC,
								description: 'Customize chunk size and overlap',
							},
						],
					},
					{
						displayName: 'Max Chunk Size (Tokens)',
						name: PARAMS.MAX_CHUNK_SIZE_TOKENS,
						type: 'number',
						default: 800,
						typeOptions: {
							minValue: 100,
							maxValue: 4096,
						},
						displayOptions: {
							show: {
								[PARAMS.CHUNKING_STRATEGY_TYPE]: [CHUNKING_STRATEGY_TYPES.STATIC],
							},
						},
						description: 'Maximum number of tokens per chunk (100-4096)',
					},
					{
						displayName: 'Chunk Overlap (Tokens)',
						name: PARAMS.CHUNK_OVERLAP_TOKENS,
						type: 'number',
						default: 400,
						displayOptions: {
							show: {
								[PARAMS.CHUNKING_STRATEGY_TYPE]: [CHUNKING_STRATEGY_TYPES.STATIC],
							},
						},
						description:
							'Number of tokens that overlap between chunks (must not exceed half of max chunk size)',
					},
				],
			},

			// Vector Store File: List pagination
			{
				displayName: 'Return All',
				name: PARAMS.RETURN_ALL,
				type: 'boolean',
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE_FILE],
						[PARAMS.OPERATION]: [VECTOR_STORE_FILE_OPERATIONS.LIST],
					},
				},
				default: false,
				description: 'Whether to return all results or only up to a given limit',
			},
			{
				displayName: 'Limit',
				name: PARAMS.LIMIT,
				type: 'number',
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.VECTOR_STORE_FILE],
						[PARAMS.OPERATION]: [VECTOR_STORE_FILE_OPERATIONS.LIST],
						[PARAMS.RETURN_ALL]: [false],
					},
				},
				typeOptions: {
					minValue: 1,
					maxValue: 100,
				},
				default: 50,
				description: 'Max number of results to return',
			},

			// ==================== File Batch Operations ====================
			{
				displayName: 'Operation',
				name: PARAMS.OPERATION,
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.FILE_BATCH],
					},
				},
				default: 'list',
				options: [
					{
						name: 'Cancel',
						value: FILE_BATCH_OPERATIONS.CANCEL,
						description: 'Cancel batch processing',
						action: 'Cancel batch',
					},
					{
						name: 'Create',
						value: FILE_BATCH_OPERATIONS.CREATE,
						description: 'Batch add files to vector store',
						action: 'Create file batch',
					},
					{
						name: 'Get',
						value: FILE_BATCH_OPERATIONS.GET,
						description: 'Get batch status',
						action: 'Get batch status',
					},
				],
			},

			// File Batch: Vector Store ID (all operations)
			{
				displayName: 'Vector Store',
				name: PARAMS.VECTOR_STORE_ID,
				type: 'resourceLocator',
				default: { mode: 'list', value: '' },
				required: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.FILE_BATCH],
					},
				},
				description: 'The vector store for the batch operation',
				modes: [
					{
						displayName: 'From List',
						name: 'list',
						type: 'list',
						typeOptions: {
							searchListMethod: 'loadVectorStores',
							searchable: true,
						},
					},
					{
						displayName: 'By ID',
						name: 'id',
						type: 'string',
						placeholder: 'e.g., vs_abc123',
					},
				],
			},

			// File Batch: Batch ID (for get, cancel)
			{
				displayName: 'Batch ID',
				name: PARAMS.BATCH_ID,
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.FILE_BATCH],
						[PARAMS.OPERATION]: [FILE_BATCH_OPERATIONS.GET, FILE_BATCH_OPERATIONS.CANCEL],
					},
				},
				default: '',
				description: 'The ID of the batch',
			},

			// File Batch: Files configuration
			{
				displayName: 'Files',
				name: PARAMS.FILES_CONFIG,
				type: 'fixedCollection',
				typeOptions: {
					multipleValues: true,
				},
				required: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.FILE_BATCH],
						[PARAMS.OPERATION]: [FILE_BATCH_OPERATIONS.CREATE],
					},
				},
				default: {},
				placeholder: 'Add File',
				options: [
					{
						name: 'file',
						displayName: 'File',
						values: [
							{
								displayName: 'File ID',
								name: 'fileId',
								type: 'string',
								required: true,
								default: '',
								description: 'The ID of the file to add',
							},
							{
								displayName: 'Chunking Strategy',
								name: PARAMS.CHUNKING_STRATEGY_TYPE,
								type: 'options',
								default: 'auto',
								description: 'Strategy for splitting files into chunks',
								options: [
									{
										name: 'Auto',
										value: CHUNKING_STRATEGY_TYPES.AUTO,
										description: 'Use default chunking (800 token chunks with 400 token overlap)',
									},
									{
										name: 'Static',
										value: CHUNKING_STRATEGY_TYPES.STATIC,
										description: 'Customize chunk size and overlap',
									},
								],
							},
							{
								displayName: 'Max Chunk Size (Tokens)',
								name: PARAMS.MAX_CHUNK_SIZE_TOKENS,
								type: 'number',
								default: 800,
								typeOptions: {
									minValue: 100,
									maxValue: 4096,
								},
								displayOptions: {
									show: {
										[PARAMS.CHUNKING_STRATEGY_TYPE]: [CHUNKING_STRATEGY_TYPES.STATIC],
									},
								},
								description: 'Maximum number of tokens per chunk (100-4096)',
							},
							{
								displayName: 'Chunk Overlap (Tokens)',
								name: PARAMS.CHUNK_OVERLAP_TOKENS,
								type: 'number',
								default: 400,
								displayOptions: {
									show: {
										[PARAMS.CHUNKING_STRATEGY_TYPE]: [CHUNKING_STRATEGY_TYPES.STATIC],
									},
								},
								description:
									'Number of tokens that overlap between chunks (must not exceed half of max chunk size)',
							},
						],
					},
				],
			},


			// ==================== Search Operations ====================
			{
				displayName: 'Operation',
				name: PARAMS.OPERATION,
				type: 'options',
				noDataExpression: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.SEARCH],
					},
				},
				default: 'semanticSearch',
				options: [
					{
						name: 'Semantic Search',
						value: SEARCH_OPERATIONS.SEMANTIC_SEARCH,
						description: 'Perform semantic search across vector store',
						action: 'Perform semantic search',
					},
				],
			},

			// Search: Vector Store ID
			{
				displayName: 'Vector Store',
				name: PARAMS.VECTOR_STORE_ID,
				type: 'resourceLocator',
				default: { mode: 'list', value: '' },
				required: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.SEARCH],
					},
				},
				description: 'The vector store to search in',
				modes: [
					{
						displayName: 'From List',
						name: 'list',
						type: 'list',
						typeOptions: {
							searchListMethod: 'loadVectorStores',
							searchable: true,
						},
					},
					{
						displayName: 'By ID',
						name: 'id',
						type: 'string',
						placeholder: 'e.g., vs_abc123',
					},
				],
			},

			// Search: Query
			{
				displayName: 'Query',
				name: PARAMS.QUERY,
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.SEARCH],
					},
				},
				default: '',
				description: 'The search query in natural language',
			},

			// Search: Max Results
			{
				displayName: 'Max Results',
				name: PARAMS.MAX_RESULTS,
				type: 'number',
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.SEARCH],
					},
				},
				typeOptions: {
					minValue: 1,
					maxValue: 50,
				},
				default: 10,
				description: 'Maximum number of results to return',
			},

			// Search: Rewrite Query
			{
				displayName: 'Rewrite Query',
				name: PARAMS.REWRITE_QUERY,
				type: 'boolean',
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.SEARCH],
					},
				},
				default: false,
				description: 'Whether to automatically rewrite the query for better results',
			},

			// Search: Additional fields
			{
				displayName: 'Additional Fields',
				name: PARAMS.ADDITIONAL_FIELDS,
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: {
					show: {
						[PARAMS.RESOURCE]: [RESOURCES.SEARCH],
					},
				},
				options: [
					{
						displayName: 'Attribute Filter',
						name: 'attributeFilter',
						type: 'json',
						default: '{}',
						description: 'Filter criteria as JSON (comparison or compound filters)',
					},
					{
						displayName: 'Ranking Options',
						name: 'rankingOptions',
						type: 'json',
						default: '{}',
						description:
							'Ranking options as JSON (ranker, score_threshold, hybrid_search settings)',
					},
				],
			},
		],
	};

	methods = {
		listSearch: {
			loadVectorStores,
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const resource = this.getNodeParameter(PARAMS.RESOURCE, 0) as string;
		const operation = this.getNodeParameter(PARAMS.OPERATION, 0) as string;

		// Get credentials and create client
		const credentials = await this.getCredentials('yandexCloudGptApi');
		const client = createVectorStoreApiClient(credentials);

		// Vector Store operations
		if (resource === RESOURCES.VECTOR_STORE) {
			if (operation === VECTOR_STORE_OPERATIONS.LIST) {
				const results = await executeVectorStoreOperation(
					{ executeFunctions: this, client, itemIndex: 0 },
					operation,
				);
				return [results as INodeExecutionData[]];
			}

			// Per-item operations
			for (let i = 0; i < items.length; i++) {
				try {
					const result = await executeVectorStoreOperation(
						{ executeFunctions: this, client, itemIndex: i },
						operation,
					);
					returnData.push(result as INodeExecutionData);
				} catch (error) {
					if (this.continueOnFail()) {
						returnData.push({
							json: { error: (error as Error).message, success: false },
							pairedItem: { item: i },
						});
						continue;
					}
					throw error;
				}
			}
		}

		// Vector Store File operations
		if (resource === RESOURCES.VECTOR_STORE_FILE) {
			if (operation === VECTOR_STORE_FILE_OPERATIONS.LIST) {
				const results = await executeVectorStoreFileOperation(
					{ executeFunctions: this, client, itemIndex: 0 },
					operation,
				);
				return [results as INodeExecutionData[]];
			}

			for (let i = 0; i < items.length; i++) {
				try {
					const result = await executeVectorStoreFileOperation(
						{ executeFunctions: this, client, itemIndex: i },
						operation,
					);
					returnData.push(result as INodeExecutionData);
				} catch (error) {
					if (this.continueOnFail()) {
						returnData.push({
							json: { error: (error as Error).message, success: false },
							pairedItem: { item: i },
						});
						continue;
					}
					throw error;
				}
			}
		}

		// File Batch operations
		if (resource === RESOURCES.FILE_BATCH) {
			for (let i = 0; i < items.length; i++) {
				try {
					const result = await executeFileBatchOperation(
						{ executeFunctions: this, client, itemIndex: i },
						operation,
					);
					returnData.push(result as INodeExecutionData);
				} catch (error) {
					if (this.continueOnFail()) {
						returnData.push({
							json: { error: (error as Error).message, success: false },
							pairedItem: { item: i },
						});
						continue;
					}
					throw error;
				}
			}
		}

		// Search operations (returns multiple results per item)
		if (resource === RESOURCES.SEARCH) {
			for (let i = 0; i < items.length; i++) {
				try {
					const results = await executeSearchOperation(
						{ executeFunctions: this, client, itemIndex: i },
						operation,
					);
					if (Array.isArray(results)) {
						returnData.push(...results);
					} else {
						returnData.push(results);
					}
				} catch (error) {
					if (this.continueOnFail()) {
						returnData.push({
							json: { error: (error as Error).message, success: false },
							pairedItem: { item: i },
						});
						continue;
					}
					throw error;
				}
			}
		}

		return [returnData];
	}
}
