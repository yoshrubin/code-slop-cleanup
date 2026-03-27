import type { ExplanationProvider, Finding } from '../types.js';

export class OpenAIExplanationProvider implements ExplanationProvider {
  constructor(
    private readonly apiKey: string,
    private readonly model: string,
    private readonly fallback: ExplanationProvider,
  ) {}

  async explainFinding(finding: Finding): Promise<string> {
    try {
      const response = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          authorization: `Bearer ${this.apiKey}`,
        },
        body: JSON.stringify({
          model: this.model,
          temperature: 0.2,
          max_tokens: 120,
          messages: [
            {
              role: 'system',
              content:
                'You explain code residue findings. Keep the explanation short, concrete, and cautious. Do not change the recommendation or confidence.',
            },
            {
              role: 'user',
              content: JSON.stringify({
                type: finding.type,
                recommendation: finding.recommendation,
                confidence: finding.confidence,
                locations: finding.locations,
                signals: finding.signals.map((signal) => signal.label),
              }),
            },
          ],
        }),
      });

      if (!response.ok) {
        throw new Error(`OpenAI request failed with ${response.status}`);
      }

      const payload = (await response.json()) as {
        choices?: Array<{
          message?: {
            content?: string;
          };
        }>;
      };
      const explanation = payload.choices?.[0]?.message?.content?.trim();

      return explanation || this.fallback.explainFinding(finding);
    } catch {
      return this.fallback.explainFinding(finding);
    }
  }
}
