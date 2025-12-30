import type {
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';

import { createVectorStoreApiClient } from '../YandexAiStudio/shared/GenericFunctions';
import { executeFileOperation } from './resources';
import { FILE_OPERATIONS, PARAMS } from './types';

export class YandexAiStudioFile implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Yandex AI Studio File',
		name: 'yandexAiStudioFile',
		icon: 'file:file.svg',
		group: ['transform'],
		version: 1,
		subtitle: '={{$parameter["operation"]}}',
		description: 'Upload and manage files in Yandex AI Studio',
		defaults: {
			name: 'Yandex AI Studio File',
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
			// Operation selector
			{
				displayName: 'Operation',
				name: PARAMS.OPERATION,
				type: 'options',
				noDataExpression: true,
				default: 'upload',
				options: [
					{
						name: 'Upload',
						value: FILE_OPERATIONS.UPLOAD,
						description: 'Upload file to Files API (required before adding to vector store)',
						action: 'Upload file',
					},
					{
						name: 'Get',
						value: FILE_OPERATIONS.GET,
						description: 'Get file metadata',
						action: 'Get file details',
					},
					{
						name: 'Delete',
						value: FILE_OPERATIONS.DELETE,
						description: 'Delete file from Files API (removes from all vector stores)',
						action: 'Delete file',
					},
					{
						name: 'List',
						value: FILE_OPERATIONS.LIST,
						description: 'List all files',
						action: 'List files',
					},
				],
			},

			// Upload: Binary Property
			{
				displayName: 'Binary Property',
				name: PARAMS.BINARY_PROPERTY,
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						[PARAMS.OPERATION]: [FILE_OPERATIONS.UPLOAD],
					},
				},
				default: 'data',
				description: 'Name of the binary property containing the file to upload',
			},

			// Upload: Purpose
			{
				displayName: 'Purpose',
				name: PARAMS.PURPOSE,
				type: 'options',
				required: true,
				displayOptions: {
					show: {
						[PARAMS.OPERATION]: [FILE_OPERATIONS.UPLOAD],
					},
				},
				default: 'assistants',
				options: [
					{
						name: 'Assistants',
						value: 'assistants',
						description: 'For use with vector stores (most common)',
					},
					{
						name: 'Fine-Tune',
						value: 'fine-tune',
						description: 'For fine-tuning models',
					},
					{
						name: 'Vision',
						value: 'vision',
						description: 'For vision API',
					},
				],
				description: 'The intended purpose of the uploaded file',
			},

			// Get/Delete: File ID
			{
				displayName: 'File ID',
				name: PARAMS.FILE_ID,
				type: 'string',
				required: true,
				displayOptions: {
					show: {
						[PARAMS.OPERATION]: [FILE_OPERATIONS.GET, FILE_OPERATIONS.DELETE],
					},
				},
				default: '',
				description: 'The ID of the file',
			},

			// List: Return All
			{
				displayName: 'Return All',
				name: PARAMS.RETURN_ALL,
				type: 'boolean',
				displayOptions: {
					show: {
						[PARAMS.OPERATION]: [FILE_OPERATIONS.LIST],
					},
				},
				default: false,
				description: 'Whether to return all results or only up to a given limit',
			},

			// List: Limit
			{
				displayName: 'Limit',
				name: PARAMS.LIMIT,
				type: 'number',
				displayOptions: {
					show: {
						[PARAMS.OPERATION]: [FILE_OPERATIONS.LIST],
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

			// List: Additional Fields
			{
				displayName: 'Additional Fields',
				name: PARAMS.ADDITIONAL_FIELDS,
				type: 'collection',
				placeholder: 'Add Field',
				default: {},
				displayOptions: {
					show: {
						[PARAMS.OPERATION]: [FILE_OPERATIONS.LIST],
					},
				},
				options: [
					{
						displayName: 'Purpose Filter',
						name: 'purpose',
						type: 'options',
						default: '',
						description: 'Filter files by purpose',
						options: [
							{ name: 'All', value: '' },
							{ name: 'Assistants', value: 'assistants' },
							{ name: 'Fine-Tune', value: 'fine-tune' },
							{ name: 'Vision', value: 'vision' },
						],
					},
				],
			},
		],
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];
		const operation = this.getNodeParameter(PARAMS.OPERATION, 0) as string;

		// Get credentials and create client
		const credentials = await this.getCredentials('yandexCloudGptApi');
		const client = createVectorStoreApiClient(credentials);

		// List operation returns all results at once
		if (operation === FILE_OPERATIONS.LIST) {
			const results = await executeFileOperation(
				{ executeFunctions: this, client, itemIndex: 0 },
				operation,
			);
			return [results as INodeExecutionData[]];
		}

		// Per-item operations (upload, get, delete)
		for (let i = 0; i < items.length; i++) {
			try {
				const result = await executeFileOperation(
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

		return [returnData];
	}
}
