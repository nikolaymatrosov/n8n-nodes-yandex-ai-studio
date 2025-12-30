import type { IOperationContext, OperationResult } from '../YandexAiStudio/shared/types';

/**
 * File operation constants
 */
export const FILE_OPERATIONS = {
	UPLOAD: 'file.upload',
	GET: 'file.get',
	DELETE: 'file.delete',
	LIST: 'file.list',
} as const;

export type FileOperation = (typeof FILE_OPERATIONS)[keyof typeof FILE_OPERATIONS];

/**
 * Parameter name constants
 * Used with getNodeParameter() to ensure type safety and consistency
 */
export const PARAMS = {
	OPERATION: 'operation',
	FILE_ID: 'fileId',
	BINARY_PROPERTY: 'binaryProperty',
	PURPOSE: 'purpose',
	RETURN_ALL: 'returnAll',
	LIMIT: 'limit',
	ADDITIONAL_FIELDS: 'additionalFields',
} as const;

export type ParamName = (typeof PARAMS)[keyof typeof PARAMS];

/**
 * File object from Files API
 */
export interface IFileObject {
	id: string;
	object: 'file';
	bytes: number;
	created_at: number;
	expires_at?: number;
	filename: string;
	purpose: string;
}

// Re-export shared types for convenience
export type { IOperationContext, OperationResult };
