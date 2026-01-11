export interface IOptions {
	temperature?: number;
	maxTokens?: number;
	topP?: number;
	maxRetries?: number;
	timeout?: number;
}

// Extended tool configs with all Yandex options
export interface WebSearchToolConfig {
	type: 'web_search';
	allowed_domains?: string[];
	user_location?: { region?: string };
	search_context_size?: 'low' | 'medium' | 'high';
}

export interface FileSearchToolConfig {
	type: 'file_search';
	vector_store_ids: string[];
}

export type YandexBuiltInTool = WebSearchToolConfig | FileSearchToolConfig;

// Wrapper for passing through n8n tool connections
export interface YandexBuiltInToolWrapper {
	__yandexBuiltInTool: true;
	config: YandexBuiltInTool;
}
