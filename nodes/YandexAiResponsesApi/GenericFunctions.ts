import type { Tool } from '@langchain/core/tools';
import { ChatOpenAI } from '@langchain/openai';
import type { ICredentialDataDecryptedObject, IExecuteFunctions } from 'n8n-workflow';
import { NodeConnectionTypes } from 'n8n-workflow';
import type { IOptions, YandexBuiltInTool, YandexBuiltInToolWrapper } from './types';

export function createYandexChatClient(
	credentials: ICredentialDataDecryptedObject,
	model: string,
	options: IOptions,
): ChatOpenAI {
	const baseUrl = (credentials.url as string) || 'https://ai.api.cloud.yandex.net/v1';

	const defaultHeaders: Record<string, string> = {
		Authorization: `Api-Key ${credentials.apiKey}`,
		'x-folder-id': credentials.folderId as string,
	};

	if (credentials.disableDataLogging) {
		defaultHeaders['x-data-logging-enabled'] = 'false';
	}

	return new ChatOpenAI({
		apiKey: credentials.apiKey as string,
		configuration: { baseURL: baseUrl, defaultHeaders },
		modelName: model,
		temperature: options.temperature ?? 0.7,
		maxTokens: options.maxTokens ?? 1024,
		topP: options.topP ?? 1,
		maxRetries: options.maxRetries ?? 2,
		timeout: options.timeout ?? 60000,
		useResponsesApi: true,
	});
}

interface ToolkitLike {
	getTools(): Tool[];
}

function isToolkit(obj: unknown): obj is ToolkitLike {
	return typeof obj === 'object' && obj !== null && 'getTools' in obj;
}

function isYandexBuiltInToolWrapper(obj: unknown): obj is YandexBuiltInToolWrapper {
	return (
		typeof obj === 'object' &&
		obj !== null &&
		'__yandexBuiltInTool' in obj &&
		(obj as YandexBuiltInToolWrapper).__yandexBuiltInTool === true
	);
}

export interface ConnectedToolsResult {
	builtInTools: YandexBuiltInTool[];
	langchainTools: Tool[];
}

/**
 * Get tools connected to the node via AiTool input,
 * separating Yandex built-in tools from LangChain tools
 */
export async function getConnectedTools(ctx: IExecuteFunctions): Promise<ConnectedToolsResult> {
	const toolConnections = (await ctx.getInputConnectionData(
		NodeConnectionTypes.AiTool,
		0,
	)) as Array<unknown> | null;

	if (!toolConnections) {
		return { builtInTools: [], langchainTools: [] };
	}

	const builtInTools: YandexBuiltInTool[] = [];
	const langchainTools: Tool[] = [];

	for (const item of toolConnections) {
		if (isYandexBuiltInToolWrapper(item)) {
			builtInTools.push(item.config);
		} else if (isToolkit(item)) {
			langchainTools.push(...item.getTools());
		} else {
			langchainTools.push(item as Tool);
		}
	}

	return { builtInTools, langchainTools };
}
