import type { ICredentialDataDecryptedObject } from 'n8n-workflow';
import OpenAI from 'openai';

/**
 * Create OpenAI client configured for Yandex AI Studio
 * Shared by both YandexAiStudioFile and YandexAiStudioVectorStore nodes
 */
export function createVectorStoreApiClient(
	credentials: ICredentialDataDecryptedObject,
): OpenAI {
	const baseUrl = (credentials.url as string) || 'https://ai.api.cloud.yandex.net/v1';

	const defaultHeaders: Record<string, string> = {
		'x-folder-id': credentials.folderId as string,
	};

	if (credentials.disableDataLogging) {
		defaultHeaders['x-data-logging-enabled'] = 'false';
	}

	return new OpenAI({
		apiKey: credentials.apiKey as string,
		baseURL: baseUrl,
		project: credentials.folderId as string,
		defaultHeaders,
	});
}
