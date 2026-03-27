import type { ExplanationProvider } from '../types.js';
import { DeterministicExplanationProvider } from './deterministic.js';
import { OpenAIExplanationProvider } from './openai.js';

export function createExplanationProvider(config: {
  enabled?: boolean;
  provider?: 'openai';
  model?: string;
}): ExplanationProvider {
  const deterministic = new DeterministicExplanationProvider();
  const apiKey = process.env.OPENAI_API_KEY;

  if (config.enabled && config.provider === 'openai' && apiKey) {
    return new OpenAIExplanationProvider(apiKey, config.model ?? 'gpt-5-mini', deterministic);
  }

  return deterministic;
}
