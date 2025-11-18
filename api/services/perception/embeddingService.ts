import { logger } from '../../utils/logger.js';

export class EmbeddingService {
  private sentimentPipeline: any;
  private embeddingPipeline: any;
  private initialized: boolean = false;

  async initialize() {
    if (this.initialized) return;

    try {
      logger.info('Initializing embedding and sentiment models...');
      if (process.env.ENABLE_EMBEDDING === 'true') {
        const { pipeline } = await import('@xenova/transformers');
        // Initialize sentiment analysis pipeline
        this.sentimentPipeline = await pipeline(
          'sentiment-analysis',
          'Xenova/distilbert-base-uncased-finetuned-sst-2-english'
        );

        // Initialize text embedding pipeline
        this.embeddingPipeline = await pipeline(
          'feature-extraction',
          'Xenova/all-MiniLM-L6-v2'
        );
      } else {
        // Fallback stubs when embedding is disabled
        this.sentimentPipeline = async (text: string) => [{ label: 'neutral', score: 0.5 }];
        this.embeddingPipeline = async (_text: string) => ({ data: new Float32Array(384).fill(0) });
      }

      this.initialized = true;
      logger.info('Models initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize models:', error);
      throw error;
    }
  }

  async generateEmbedding(text: string): Promise<number[]> {
    if (!this.initialized) await this.initialize();

    try {
      const output = await this.embeddingPipeline(text, {
        pooling: 'mean',
        normalize: true,
      });

      // Convert tensor to array
      return Array.from(output.data);
    } catch (error) {
      logger.error('Error generating embedding:', error);
      throw error;
    }
  }

  async analyzeSentiment(text: string): Promise<{ label: string; score: number }> {
    if (!this.initialized) await this.initialize();

    try {
      const result = await this.sentimentPipeline(text);
      return result[0];
    } catch (error) {
      logger.error('Error analyzing sentiment:', error);
      throw error;
    }
  }

  async analyzeEmotion(text: string): Promise<string> {
    // Simple emotion detection based on keywords
    const emotions = {
      joy: ['happy', 'excited', 'joyful', 'cheerful', 'delighted'],
      sadness: ['sad', 'depressed', 'melancholy', 'sorrowful'],
      anger: ['angry', 'furious', 'mad', 'irritated'],
      fear: ['afraid', 'scared', 'anxious', 'worried'],
      surprise: ['surprised', 'amazed', 'astonished'],
      neutral: []
    };

    const lowerText = text.toLowerCase();
    let detectedEmotion = 'neutral';
    let maxMatches = 0;

    for (const [emotion, keywords] of Object.entries(emotions)) {
      if (emotion === 'neutral') continue;
      
      const matches = keywords.filter(keyword => lowerText.includes(keyword)).length;
      if (matches > maxMatches) {
        maxMatches = matches;
        detectedEmotion = emotion;
      }
    }

    return detectedEmotion;
  }
}

export const embeddingService = new EmbeddingService();