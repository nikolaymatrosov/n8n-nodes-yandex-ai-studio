import { HumanMessage, SystemMessage } from '@langchain/core/messages';
import type {
	IExecuteFunctions,
	INodeExecutionData,
	INodeType,
	INodeTypeDescription,
} from 'n8n-workflow';
import { NodeConnectionTypes, NodeOperationError } from 'n8n-workflow';
import { createYandexChatClient, getConnectedTools } from './GenericFunctions';
import { loadModels } from './loadModels';
import type { IOptions } from './types';
import { AgentExecutor, createToolCallingAgent } from '@langchain/classic/agents';
import { ChatPromptTemplate, MessagesPlaceholder } from '@langchain/core/prompts';
import { BaseCallbackHandler } from '@langchain/core/callbacks/base';

export class YandexAiResponsesApi implements INodeType {
	description: INodeTypeDescription = {
		displayName: 'Yandex AI Responses API',
		name: 'yandexAiResponsesApi',
		icon: 'file:yandexAiResponsesApi.svg',
		group: ['transform'],
		version: 1,
		description:
			'Use Yandex AI with OpenAI Responses API for chat completions with pluggable tools',
		defaults: {
			name: 'Yandex AI Responses API',
		},
		codex: {
			alias: ['YandexGPT', 'Yandex AI Studio', 'Responses API'],
			categories: ['AI'],
			subcategories: {
				AI: ['Chat', 'Language Models'],
			},
		},
		inputs: [
			{ type: NodeConnectionTypes.Main },
			{ type: NodeConnectionTypes.AiTool, displayName: 'Tools' },
		],
		outputs: [NodeConnectionTypes.Main],
		credentials: [
			{
				name: 'yandexOpenAIApi',
				required: true,
			},
		],
		properties: [
			// Model selector
			{
				displayName: 'Model',
				name: 'model',
				type: 'resourceLocator',
				required: true,
				default: { mode: 'list', value: '' },
				modes: [
					{
						displayName: 'From List',
						name: 'list',
						type: 'list',
						typeOptions: {
							searchListMethod: 'loadModels',
							searchable: true,
						},
					},
					{
						displayName: 'By ID',
						name: 'id',
						type: 'string',
						placeholder: 'yandexgpt/latest',
					},
				],
				description: 'Yandex AI model to use',
			},

			// Message input
			{
				displayName: 'Message',
				name: 'message',
				type: 'string',
				default: '={{ $json.chatInput }}',
				required: true,
				typeOptions: {
					rows: 4,
				},
				description: 'The message to send to the AI',
			},

			// System prompt
			{
				displayName: 'System Prompt',
				name: 'systemPrompt',
				type: 'string',
				default: '',
				typeOptions: {
					rows: 4,
				},
				description: 'Optional system instructions for the AI',
			},

			// Previous response ID for conversation continuity
			{
				displayName: 'Previous Response ID',
				name: 'previousResponseId',
				type: 'string',
				default: '',
				description:
					'ID from a previous response to continue the conversation. Leave empty for a new conversation.',
			},

			// Options collection
			{
				displayName: 'Options',
				name: 'options',
				type: 'collection',
				placeholder: 'Add Option',
				default: {},
				options: [
					{
						displayName: 'Max Retries',
						name: 'maxRetries',
						type: 'number',
						default: 2,
						description: 'Maximum number of retries on API errors',
					},
					{
						displayName: 'Max Tokens',
						name: 'maxTokens',
						type: 'number',
						default: 1024,
						description: 'Maximum number of tokens to generate',
					},
					{
						displayName: 'Temperature',
						name: 'temperature',
						type: 'number',
						default: 0.7,
						typeOptions: {
							minValue: 0,
							maxValue: 2,
							numberStepSize: 0.1,
						},
						description: 'Controls randomness (0 = deterministic, 2 = very random)',
					},
					{
						displayName: 'Timeout',
						name: 'timeout',
						type: 'number',
						default: 60000,
						description: 'Request timeout in milliseconds',
					},
					{
						displayName: 'Top P',
						name: 'topP',
						type: 'number',
						default: 1,
						typeOptions: {
							minValue: 0,
							maxValue: 1,
						},
						description: 'Nucleus sampling parameter',
					},
				],
			},
		],
	};

	methods = {
		listSearch: {
			loadModels,
		},
	};

	async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
		const credentials = await this.getCredentials('yandexOpenAIApi');
		const items = this.getInputData();
		const returnData: INodeExecutionData[] = [];

		// Get connected tools once (same for all items)
		const { builtInTools, langchainTools } = await getConnectedTools(this);

		for (let i = 0; i < items.length; i++) {
			try {
				const message = this.getNodeParameter('message', i) as string;
				const model = this.getNodeParameter('model', i, '', { extractValue: true }) as string;
				const systemPrompt = this.getNodeParameter(
					'systemPrompt',
					i,
					'You are a helpful assistant.',
				) as string;
				const previousResponseId = this.getNodeParameter('previousResponseId', i, '') as string;
				const options = this.getNodeParameter('options', i, {}) as IOptions;

				// Create LangChain client
				let llm = createYandexChatClient(credentials, model, options);

				// Build messages
				const messages = [];
				if (systemPrompt) {
					messages.push(new SystemMessage(systemPrompt));
				}
				messages.push(new HumanMessage(message));

				// // Build invoke options for conversation continuity
				// const invokeOptions: Record<string, unknown> = {};
				// if (previousResponseId) {
				// 	invokeOptions.previousResponseId = previousResponseId;
				// }

				const prompt = ChatPromptTemplate.fromMessages([
					['system', systemPrompt],
					['human', '{input}'],
					new MessagesPlaceholder('agent_scratchpad'),
				]);

				const boundLLM = llm.bindTools(builtInTools);

				const agent = await createToolCallingAgent({
					llm: boundLLM,
					tools: langchainTools, // внешние tools здесь
					prompt,
				});

				const executor = new AgentExecutor({
					agent,
					tools: langchainTools,
					returnIntermediateSteps: true,
				});
				// Invoke the model
				executor.returnOnlyOutputs = false;

				class CaptureResponsesHandler extends BaseCallbackHandler {
					name = 'capture-responses-handler';
					public responses: Array<{ id: string; metadata: any }> = [];

					async handleLLMEnd(output: any) {
						try {
							// Extract first generation from output.generations array
							const firstGeneration = output?.generations?.[0]?.[0];
							if (!firstGeneration) return;

							// Get the AI message from the generation
							const aiMessage = firstGeneration.message;
							if (!aiMessage) return;

							// Extract response_metadata from the message
							const responseMetadata = aiMessage.response_metadata;
							if (!responseMetadata) return;

							// Store response ID and full metadata if ID exists
							const responseId = responseMetadata.id;
							if (responseId) {
								this.responses.push({
									id: responseId,
									metadata: responseMetadata,
								});
							}
						} catch (error) {
							// Silently ignore errors in metadata extraction
							// to avoid breaking the main execution flow
						}
					}
				}

				const capture = new CaptureResponsesHandler();

				const response = await executor.invoke(
					{ input: message },
					{
						// ...invokeOptions,
						callbacks: [capture],
						configurable: {
							previousResponseId: previousResponseId,
						},
					},
				);
				// Return response
				returnData.push({
					json: {
						...response,
						responseId: capture.responses[capture.responses.length - 1]?.id || undefined,
					},
					pairedItem: { item: i },
				});
			} catch (error) {
				if (this.continueOnFail()) {
					returnData.push({
						json: {
							error: (error as Error).message,
							success: false,
						},
						pairedItem: { item: i },
					});
					continue;
				}
				throw new NodeOperationError(this.getNode(), (error as Error).message, {
					itemIndex: i,
				});
			}
		}

		return [returnData];
	}
}
