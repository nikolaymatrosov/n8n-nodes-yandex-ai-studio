import type { IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import { NodeOperationError } from 'n8n-workflow';
import type OpenAI from 'openai';
import type { IOperationContext, OperationResult } from '../types';
import { SEARCH_OPERATIONS, PARAMS } from '../types';

/**
 * Execute a search operation based on the operation type
 */
export async function executeSearchOperation(
	context: IOperationContext,
	operation: string,
): Promise<OperationResult> {
	const { executeFunctions, client, itemIndex } = context;

	switch (operation) {
		case SEARCH_OPERATIONS.SEMANTIC_SEARCH:
			return await performSemanticSearch(executeFunctions, client, itemIndex);
		default:
			throw new NodeOperationError(
				executeFunctions.getNode(),
				`Unknown search operation: ${operation}`,
			);
	}
}

/**
 * Perform semantic search across vector store
 */
async function performSemanticSearch(
	executeFunctions: IExecuteFunctions,
	client: OpenAI,
	i: number,
): Promise<INodeExecutionData[]> {
	const vectorStoreId = executeFunctions.getNodeParameter(PARAMS.VECTOR_STORE_ID, i, '', {
		extractValue: true,
	}) as string;
	const query = executeFunctions.getNodeParameter(PARAMS.QUERY, i) as string;

	const body: any = {
		query,
	};

	// Optional parameters
	const maxResults = executeFunctions.getNodeParameter(PARAMS.MAX_RESULTS, i, 10) as number;
	if (maxResults) {
		body.max_num_results = maxResults;
	}

	const rewriteQuery = executeFunctions.getNodeParameter(
		PARAMS.REWRITE_QUERY,
		i,
		false,
	) as boolean;
	if (rewriteQuery) {
		body.rewrite_query = true;
	}

	const additionalFields = executeFunctions.getNodeParameter(
		PARAMS.ADDITIONAL_FIELDS,
		i,
		{},
	) as any;

	if (additionalFields.attributeFilter) {
		body.attribute_filter = JSON.parse(additionalFields.attributeFilter);
	}

	if (additionalFields.rankingOptions) {
		body.ranking_options = JSON.parse(additionalFields.rankingOptions);
	}

	// Use the search method from OpenAI SDK
	const result: any = await client.vectorStores.search(vectorStoreId, body);

	// Return each search result as separate item
	if (result.data && Array.isArray(result.data)) {
		return result.data.map((item: any) => ({
			json: {
				...item,
				search_query: result.search_query,
			},
			pairedItem: { item: i },
		}));
	}

	// If no data array, return empty results
	return [];
}
