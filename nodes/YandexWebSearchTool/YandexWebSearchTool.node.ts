import type {
	INodeType,
	INodeTypeDescription,
	ISupplyDataFunctions,
	SupplyData,
} from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';
import type { WebSearchToolConfig, YandexBuiltInToolWrapper } from '../YandexAiResponsesApi/types';

export class YandexWebSearchTool implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Yandex Web Search Tool',
		name: 'yandexWebSearchTool',
		icon: 'file:yandexWebSearchTool.svg',
		group: ['transform'],
		version: 1,
		description: 'Web search tool for Yandex AI Responses API',
		defaults: {
			name: 'Yandex Web Search',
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
		properties: [
			{
				displayName: 'Allowed Domains',
				name: 'allowedDomains',
				type: 'fixedCollection',
				typeOptions: {
					multipleValues: true,
				},
				default: {},
				description: 'Domains to restrict search to',
				options: [
					{
						name: 'domains',
						displayName: 'Domains',
						values: [
							{
								displayName: 'Domain',
								name: 'domain',
								type: 'string',
								default: '',
								placeholder: 'example.com',
								description: 'Domain to include in search',
							},
						],
					},
				],
			},
			{
				displayName: 'User Location Region',
				name: 'userLocationRegion',
				type: 'options',
				// eslint-disable-next-line n8n-nodes-base/node-param-options-type-unsorted-items
				options: [
					{ name: 'Default', value: '' },
					{ name: 'Russia (225)', value: '225' },
					{ name: 'Kazakhstan (159)', value: '159' },
					{ name: 'Belarus (149)', value: '149' },
					{ name: 'Ukraine (187)', value: '187' },
				],
				default: '',
				description: 'Region to prefer when forming search results',
			},
			{
				displayName: 'Search Context Size',
				name: 'searchContextSize',
				type: 'options',
				options: [
					{ name: 'Low', value: 'low' },
					{ name: 'Medium', value: 'medium' },
					{ name: 'High', value: 'high' },
				],
				default: 'medium',
				description: 'Amount of context to include from search results',
			},
		],
	};

	async supplyData(this: ISupplyDataFunctions, itemIndex: number): Promise<SupplyData> {
		const allowedDomainsData = this.getNodeParameter('allowedDomains', itemIndex, {}) as {
			domains?: Array<{ domain: string }>;
		};
		const userLocationRegion = this.getNodeParameter('userLocationRegion', itemIndex, '') as string;
		const searchContextSize = this.getNodeParameter(
			'searchContextSize',
			itemIndex,
			'medium',
		) as string;

		const toolConfig: WebSearchToolConfig = {
			type: 'web_search',
		};

		const allowedDomains = (allowedDomainsData.domains || [])
			.map((d) => d.domain.trim())
			.filter(Boolean);

		if (allowedDomains.length > 0) {
			toolConfig.allowed_domains = allowedDomains;
		}

		if (userLocationRegion) {
			toolConfig.user_location = { region: userLocationRegion };
		}

		if (searchContextSize !== 'medium') {
			toolConfig.search_context_size = searchContextSize as 'low' | 'medium' | 'high';
		}

		const wrapper: YandexBuiltInToolWrapper = {
			__yandexBuiltInTool: true,
			config: toolConfig,
		};

		return {
			response: wrapper,
		};
	}
}
