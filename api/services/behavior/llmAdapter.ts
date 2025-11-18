import { logger } from '../../utils/logger.js';

export class LLMAdapter {
  private generator: any;
  private initialized: boolean = false;

  async initialize() {
    if (this.initialized) return;

    try {
      logger.info('Initializing LLM adapter...');
      if (process.env.ENABLE_LLM === 'true') {
        const { pipeline } = await import('@xenova/transformers');
        // Use a smaller model for demo purposes
        this.generator = await pipeline(
          'text-generation',
          'Xenova/distilgpt2',
          { revision: 'main' }
        );
      } else {
        // Fallback stub when LLM is disabled
        this.generator = async (prompt: string, _opts: any) => [
          { generated_text: `${prompt}\n\n[LLM disabled: returning prompt as-is]` }
        ];
      }

      this.initialized = true;
      logger.info('LLM adapter initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize LLM adapter:', error);
      throw error;
    }
  }

  async generateContent(
    prompt: string,
    options: {
      maxLength?: number;
      temperature?: number;
      topP?: number;
      numReturnSequences?: number;
    } = {}
  ): Promise<string[]> {
    if (!this.initialized) await this.initialize();

    try {
      const results = await this.generator(prompt, {
        max_length: options.maxLength || 100,
        temperature: options.temperature || 0.7,
        top_p: options.topP || 0.9,
        num_return_sequences: options.numReturnSequences || 1,
        do_sample: true,
      });

      return results.map((result: any) => String(result.generated_text || '').trim());
    } catch (error) {
      logger.error('Error generating content:', error);
      throw error;
    }
  }

  async generateWithPersona(
    systemPrompt: string,
    userPrompt: string,
    personaConstraints: Record<string, any>,
    options: {
      maxLength?: number;
      temperature?: number;
    } = {}
  ): Promise<string[]> {
    const fullPrompt = this.buildPersonaPrompt(systemPrompt, userPrompt, personaConstraints);
    
    return this.generateContent(fullPrompt, {
      maxLength: options.maxLength || 150,
      temperature: options.temperature || 0.8,
      numReturnSequences: 3, // Generate 3 candidates
    });
  }

  private buildPersonaPrompt(
    systemPrompt: string,
    userPrompt: string,
    personaConstraints: Record<string, any>
  ): string {
    const personaStr = Object.entries(personaConstraints)
      .map(([key, value]) => `${key}=${value}`)
      .join('; ');

    return `${systemPrompt}

Persona constraints: ${personaStr}

User: ${userPrompt}

Assistant:`;
  }
}

export const llmAdapter = new LLMAdapter();