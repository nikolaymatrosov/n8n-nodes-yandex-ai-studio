import type {
	INodeType,
	INodeTypeDescription,
	ISupplyDataFunctions,
	SupplyData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';
import type { FileSearchToolConfig, YandexBuiltInToolWrapper } from '../YandexAiResponsesApi/types';
import { loadVectorStores } from '../YandexAiStudioVectorStore/GenericFunctions';

export class YandexFileSearchTool implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Yandex File Search Tool',
		name: 'yandexFileSearchTool',
		icon: 'file:yandexFileSearchTool.svg',
		group: ['transform'],
		version: 1,
		description: 'File search tool for Yandex AI Responses API using vector stores',
		defaults: {
			name: 'Yandex File Search',
		},
		codex: {
			categories: ['AI'],
			subcategories: {
				AI: ['Tools'],
			},
		},
		inputs: [],
		outputs: [NodeConnectionTypes.AiTool],
		outputNames: ['Tool'],
		credentials: [
			{
				name: 'yandexOpenAIApi',
				required: true,
			},
		],
		properties: [
			{
				displayName: 'Vector Store',
				name: 'vectorStoreId',
				type: 'resourceLocator',
				required: true,
				default: { mode: 'list', value: '' },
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
						placeholder: 'vs_abc123',
					},
				],
				description: 'Vector store to search in',
			},
		],
	};

	methods = {
		listSearch: {
			loadVectorStores,
		},
	};

	async supplyData(this: ISupplyDataFunctions, itemIndex: number): Promise<SupplyData> {
		const vectorStoreId = this.getNodeParameter(
			'vectorStoreId',
			itemIndex,
			{ mode: 'id', value: '' },
			{ extractValue: true },
		) as string;

		const toolConfig: FileSearchToolConfig = {
			type: 'file_search',
			vector_store_ids: [vectorStoreId],
		};

		const wrapper: YandexBuiltInToolWrapper = {
			__yandexBuiltInTool: true,
			config: toolConfig,
		};

		return {
			response: wrapper,
		};
	}
}
