import type { IExecuteFunctions, INodeExecutionData } from 'n8n-workflow';
import type OpenAI from 'openai';

/**
 * Operation context passed to all operation functions
 * Shared by both YandexAiStudioFile and YandexAiStudioVectorStore nodes
 */
export interface IOperationContext {
	executeFunctions: IExecuteFunctions;
	client: OpenAI;
	itemIndex: number;
}

/**
 * Shared return type for operations
 */
export type OperationResult = INodeExecutionData | INodeExecutionData[];
