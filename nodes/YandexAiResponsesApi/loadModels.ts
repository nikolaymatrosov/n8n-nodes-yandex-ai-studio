import type { ILoadOptionsFunctions, INodeListSearchResult } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import OpenAI from 'openai';

export async function loadModels(
	this: ILoadOptionsFunctions,
	filter?: string,
): Promise<INodeListSearchResult> {
	const credentials = await this.getCredentials('yandexOpenAIApi');
	const baseURL = (credentials.url as string) || 'https://ai.api.cloud.yandex.net/v1';

	const defaultHeaders: Record<string, string> = {
		'x-folder-id': credentials.folderId as string,
	};

	if (credentials.disableDataLogging) {
		defaultHeaders['x-data-logging-enabled'] = 'false';
	}

	const openai = new OpenAI({
		baseURL,
		apiKey: credentials.apiKey as string,
		defaultHeaders,
	});

	try {
		const { data: models = [] } = await openai.models.list();

		let results = models
			.filter((model: { id: string }) => {
				const id = model.id.toLowerCase();
				return id.startsWith('gpt://');
			})
			.map((model: { id: string }) => ({
				name: model.id,
				value: model.id,
			}));

		if (filter) {
			const filterLower = filter.toLowerCase();
			results = results.filter(
				(item) =>
					item.name.toLowerCase().includes(filterLower) ||
					item.value.toLowerCase().includes(filterLower),
			);
		}

		results.sort((a, b) => a.name.localeCompare(b.name));

		return { results };
	} catch (error: any) {
		throw new NodeOperationError(this.getNode(), `Failed to load models: ${error.message}`);
	}
}
