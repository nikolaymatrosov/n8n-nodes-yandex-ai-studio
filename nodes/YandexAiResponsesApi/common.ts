import { HumanMessage } from '@langchain/core/messages';
import type { BaseMessage } from '@langchain/core/messages';
import { ChatPromptTemplate, type BaseMessagePromptTemplateLike } from '@langchain/core/prompts';
import type { AgentAction, AgentFinish } from '@langchain/classic/agents';
import type { ToolsAgentAction } from '@langchain/classic/dist/agents/tool_calling/output_parser';
import type { BaseChatMemory } from '@langchain/classic/memory';
import { BINARY_ENCODING, NodeConnectionTypes } from 'n8n-workflow';
import type { IExecuteFunctions, ISupplyDataFunctions } from 'n8n-workflow';

/* -----------------------------------------------------------
   Binary Data Helpers
----------------------------------------------------------- */
function isTextFile(mimeType: string): boolean {
	return (
		mimeType.startsWith('text/') ||
		mimeType === 'application/json' ||
		mimeType === 'application/xml' ||
		mimeType === 'application/csv' ||
		mimeType === 'application/x-yaml' ||
		mimeType === 'application/yaml'
	);
}

function isImageFile(mimeType: string): boolean {
	return mimeType.startsWith('image/');
}

/**
 * Extracts binary messages (images and text files) from the input data.
 * When operating in filesystem mode, the binary stream is first converted to a buffer.
 *
 * Images are converted to base64 data URLs.
 * Text files are read as UTF-8 text and included in the message content.
 *
 * @param ctx - The execution context
 * @param itemIndex - The current item index
 * @returns A HumanMessage containing the binary messages (images and text files).
 */
export async function extractBinaryMessages(
	ctx: IExecuteFunctions | ISupplyDataFunctions,
	itemIndex: number,
): Promise<HumanMessage> {
	const binaryData = ctx.getInputData()?.[itemIndex]?.binary ?? {};
	const binaryMessages = await Promise.all(
		Object.values(binaryData)
			// select only the files we can process
			.filter((data) => isImageFile(data.mimeType) || isTextFile(data.mimeType))
			.map(async (data) => {
				// Handle images
				if (isImageFile(data.mimeType)) {
					let binaryUrlString: string;

					// In filesystem mode we need to get binary stream by id before converting it to buffer
					if (data.id) {
						const binaryBuffer = await ctx.helpers.binaryToBuffer(
							await ctx.helpers.getBinaryStream(data.id),
						);
						binaryUrlString = `data:${data.mimeType};base64,${Buffer.from(binaryBuffer).toString(
							BINARY_ENCODING,
						)}`;
					} else {
						binaryUrlString = data.data.includes('base64')
							? data.data
							: `data:${data.mimeType};base64,${data.data}`;
					}

					return {
						type: 'image_url',
						image_url: {
							url: binaryUrlString,
						},
					};
				}
				// Handle text files
				else {
					let textContent: string;
					if (data.id) {
						const binaryBuffer = await ctx.helpers.binaryToBuffer(
							await ctx.helpers.getBinaryStream(data.id),
						);
						textContent = binaryBuffer.toString('utf-8');
					} else {
						// Data might be base64 encoded with or without data URL prefix
						if (data.data.includes('base64,')) {
							const base64Data = data.data.split('base64,')[1];
							textContent = Buffer.from(base64Data, 'base64').toString('utf-8');
						} else {
							// Default: binary data is base64-encoded without prefix
							textContent = Buffer.from(data.data, 'base64').toString('utf-8');
						}
					}

					return {
						type: 'text',
						text: `File: ${data.fileName ?? 'attachment'}\nContent:\n${textContent}`,
					};
				}
			}),
	);
	return new HumanMessage({
		content: [...binaryMessages],
	});
}

/* -----------------------------------------------------------
   Agent Output Format Helpers
----------------------------------------------------------- */
/**
 * Fixes empty content messages in agent steps.
 *
 * This function is necessary when using RunnableSequence.from in LangChain.
 * If a tool doesn't have any arguments, LangChain returns input: '' (empty string).
 * This can throw an error for some providers (like Anthropic) which expect the input to always be an object.
 * This function replaces empty string inputs with empty objects to prevent such errors.
 *
 * @param steps - The agent steps to fix
 * @returns The fixed agent steps
 */
export function fixEmptyContentMessage(
	steps: AgentFinish | ToolsAgentAction[],
): AgentFinish | ToolsAgentAction[] {
	if (!Array.isArray(steps)) return steps;

	steps.forEach((step) => {
		if ('messageLog' in step && step.messageLog !== undefined) {
			if (Array.isArray(step.messageLog)) {
				step.messageLog.forEach((message: BaseMessage) => {
					if ('content' in message && Array.isArray(message.content)) {
						(message.content as Array<{ input?: string | object }>).forEach((content) => {
							if (content.input === '') {
								content.input = {};
							}
						});
					}
				});
			}
		}
	});

	return steps;
}

/**
 * Ensures consistent handling of outputs regardless of the model used,
 * providing a unified output format for further processing.
 *
 * This method is necessary to handle different output formats from various language models.
 * Specifically, it checks if the agent step is the final step (contains returnValues) and determines
 * if the output is a simple string (e.g., from OpenAI models) or an array of outputs (e.g., from Anthropic models).
 *
 * Examples:
 * 1. Anthropic model output:
 * ```json
 *    {
 *      "output": [
 *        {
 *          "index": 0,
 *          "type": "text",
 *          "text": "The result of the calculation is approximately 1001.8166..."
 *        }
 *      ]
 *    }
 *```
 * 2. OpenAI model output:
 * ```json
 *    {
 *      "output": "The result of the calculation is approximately 1001.82..."
 *    }
 * ```
 *
 * @param steps - The agent finish or agent action steps.
 * @returns The modified agent finish steps or the original steps.
 */
export function handleAgentFinishOutput(
	steps: AgentFinish | AgentAction[],
): AgentFinish | AgentAction[] {
	type AgentMultiOutputFinish = AgentFinish & {
		returnValues: { output: Array<{ text: string; type: string; index: number }> };
	};
	const agentFinishSteps = steps as AgentMultiOutputFinish | AgentFinish;

	if (agentFinishSteps.returnValues) {
		const isMultiOutput = Array.isArray(agentFinishSteps.returnValues?.output);
		if (isMultiOutput) {
			const multiOutputSteps = agentFinishSteps.returnValues.output as Array<{
				index: number;
				type: string;
				text?: string;
				thinking?: string;
			}>;

			// Filter out thinking blocks and join text blocks
			const textOutputs = multiOutputSteps
				.filter((output) => output.type === 'text' && output.text)
				.map((output) => output.text)
				.join('\n')
				.trim();

			if (textOutputs) {
				agentFinishSteps.returnValues.output = textOutputs;
			} else {
				const thinkingOutputs = multiOutputSteps
					.filter((output) => output.type === 'thinking' && output.thinking)
					.map((output) => output.thinking)
					.join('\n')
					.trim();

				if (thinkingOutputs) {
					agentFinishSteps.returnValues.output = thinkingOutputs;
				} else {
					// no output was found
					agentFinishSteps.returnValues.output = '';
				}
			}
			return agentFinishSteps;
		}
	}

	return agentFinishSteps;
}

/**
 * Wraps the parsed output so that it can be stored in memory.
 * If memory is connected, the output is stringified.
 *
 * @param output - The parsed output object
 * @param memory - The connected memory (if any)
 * @returns The formatted output object
 */
export function handleParsedStepOutput(
	output: Record<string, unknown>,
	memory?: BaseChatMemory,
): { returnValues: Record<string, unknown>; log: string } {
	return {
		returnValues: memory ? { output: JSON.stringify(output) } : output,
		log: 'Final response formatted',
	};
}

/**
 * Retrieves the memory instance from the input connection if it is connected
 *
 * @param ctx - The execution context
 * @returns The connected memory (if any)
 */
export async function getOptionalMemory(
	ctx: IExecuteFunctions | ISupplyDataFunctions,
): Promise<BaseChatMemory | undefined> {
	return (await ctx.getInputConnectionData(NodeConnectionTypes.AiMemory, 0)) as
		| BaseChatMemory
		| undefined;
}

/**
 * Creates the chat prompt from messages.
 *
 * @param messages - The messages array
 * @returns The ChatPromptTemplate instance
 */
export function preparePrompt(messages: BaseMessagePromptTemplateLike[]): ChatPromptTemplate {
	return ChatPromptTemplate.fromMessages(messages);
}
