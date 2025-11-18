import { prisma } from '../../config/database.js';
import { redis } from '../../config/redis.js';
import { embeddingService } from './embeddingService.js';
import { TrendDetector } from './trendDetector.js';
import { logger } from '../../utils/logger.js';
import { PerceptionVector } from '../../../shared/types.js';

export interface RawPerceptionData {
  platform: string;
  text: string;
  timestamp?: Date;
  metadata?: any;
  userId?: string;
}

export class PerceptionEngine {
  private trendDetector: TrendDetector;
  private cacheKey = 'perception:latest';

  constructor() {
    this.trendDetector = new TrendDetector();
  }

  /**
   * Ingest raw perception data from various sources
   */
  async ingest(data: RawPerceptionData): Promise<void> {
    try {
      logger.info(`Ingesting perception data from ${data.platform}`);

      // Generate embedding and sentiment analysis
      const [embedding, sentiment, emotion] = await Promise.all([
        embeddingService.generateEmbedding(data.text),
        embeddingService.analyzeSentiment(data.text),
        embeddingService.analyzeEmotion(data.text)
      ]);

      // Store raw perception event
      const perceptionEvent = await prisma.perceptionEvent.create({
        data: {
          platform: data.platform,
          text: data.text,
          embedding,
          sentiment: sentiment.score,
          emotion,
          language: this.detectLanguage(data.text),
          metadata: data.metadata || {},
          timestamp: data.timestamp || new Date(),
        }
      });

      logger.info(`Perception event stored: ${perceptionEvent.id}`);

      // Trigger aggregation if needed
      await this.triggerAggregation();

    } catch (error) {
      logger.error('Error ingesting perception data:', error);
      throw error;
    }
  }

  /**
   * Get the latest perception vector
   */
  async getLatestPerceptionVector(): Promise<PerceptionVector | null> {
    try {
      // Check cache first
      const cached = await redis.get(this.cacheKey);
      if (cached) {
        return JSON.parse(cached);
      }

      // Get latest from database
      const latest = await prisma.perceptionVector.findFirst({
        orderBy: { timestamp: 'desc' }
      });

      if (!latest) {
        return null;
      }

      const perceptionVector: PerceptionVector = {
        timestamp: latest.timestamp.toISOString(),
        dominantTopics: latest.dominantTopics as any,
        emotionEnergy: latest.emotionEnergy,
        surgeType: latest.surgeType as 'spike' | 'shift' | 'stream',
        velocity: latest.velocity,
        geoDistribution: latest.geoDistribution as any,
        sampleTexts: latest.sampleTexts as any,
      };

      // Cache for 5 minutes
      await redis.setex(this.cacheKey, 300, JSON.stringify(perceptionVector));

      return perceptionVector;
    } catch (error) {
      logger.error('Error getting latest perception vector:', error);
      throw error;
    }
  }

  /**
   * Get perception by ID
   */
  async getPerceptionById(perceptionId: string): Promise<PerceptionVector | null> {
    try {
      const perception = await prisma.perceptionVector.findUnique({
        where: { id: perceptionId }
      });

      if (!perception) {
        return null;
      }

      return {
        timestamp: perception.timestamp.toISOString(),
        dominantTopics: perception.dominantTopics as any,
        emotionEnergy: perception.emotionEnergy,
        surgeType: perception.surgeType as 'spike' | 'shift' | 'stream',
        velocity: perception.velocity,
        geoDistribution: perception.geoDistribution as any,
        sampleTexts: perception.sampleTexts as any,
      };
    } catch (error) {
      logger.error('Error getting perception by ID:', error);
      throw error;
    }
  }

  /**
   * Get historical perception vectors
   */
  async getPerceptionHistory(from: Date, to: Date): Promise<PerceptionVector[]> {
    try {
      const vectors = await prisma.perceptionVector.findMany({
        where: {
          timestamp: {
            gte: from,
            lte: to,
          }
        },
        orderBy: { timestamp: 'asc' }
      });

      return vectors.map((vector: any) => ({
        timestamp: vector.timestamp.toISOString(),
        dominantTopics: vector.dominantTopics as any,
        emotionEnergy: vector.emotionEnergy,
        surgeType: vector.surgeType as 'spike' | 'shift' | 'stream',
        velocity: vector.velocity,
        geoDistribution: vector.geoDistribution as any,
        sampleTexts: vector.sampleTexts as any,
      }));
    } catch (error) {
      logger.error('Error getting perception history:', error);
      throw error;
    }
  }

  /**
   * Aggregate perception events into a perception vector
   */
  async aggregatePerceptionVector(): Promise<PerceptionVector> {
    try {
      const now = new Date();
      const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

      // Get recent events
      const recentEvents = await prisma.perceptionEvent.findMany({
        where: {
          timestamp: {
            gte: oneHourAgo,
            lte: now,
          }
        },
        orderBy: { timestamp: 'asc' }
      });

      if (recentEvents.length === 0) {
        throw new Error('No recent perception events to aggregate');
      }

      // Calculate metrics
      const emotionEnergy = this.calculateEmotionEnergy(recentEvents);
      const dominantTopics = await this.extractDominantTopics(recentEvents);
      const sampleTexts = this.getSampleTexts(recentEvents);
      const velocity = this.calculateVelocity(recentEvents);
      const surgeType = await this.detectSurgeType(recentEvents);

      const perceptionVector: PerceptionVector = {
        timestamp: now.toISOString(),
        dominantTopics,
        emotionEnergy,
        surgeType,
        velocity,
        sampleTexts,
      };

      // Store in database
      await prisma.perceptionVector.create({
        data: {
          timestamp: now,
          emotionEnergy,
          surgeType,
          velocity,
          dominantTopics: dominantTopics as any,
          sampleTexts: sampleTexts as any,
        }
      });

      // Update cache
      await redis.setex(this.cacheKey, 300, JSON.stringify(perceptionVector));

      logger.info(`Perception vector aggregated: ${emotionEnergy} energy, ${surgeType} surge`);

      return perceptionVector;
    } catch (error) {
      logger.error('Error aggregating perception vector:', error);
      throw error;
    }
  }

  private async triggerAggregation(): Promise<void> {
    // Simple trigger - could be enhanced with more sophisticated logic
    const lastAggregation = await redis.get('perception:last_aggregation');
    const now = Date.now();
    
    if (!lastAggregation || (now - parseInt(lastAggregation)) > 60 * 60 * 1000) {
      // It's been more than an hour since last aggregation
      try {
        await this.aggregatePerceptionVector();
        await redis.set('perception:last_aggregation', now.toString());
      } catch (error) {
        logger.error('Error triggering aggregation:', error);
      }
    }
  }

  private calculateEmotionEnergy(events: any[]): number {
    if (events.length === 0) return 0;

    const sentiments = events.map(e => e.sentiment || 0);
    const avgSentiment = sentiments.reduce((a, b) => a + b, 0) / sentiments.length;
    
    // Scale to -100 to +100 range
    return Math.round(avgSentiment * 200 - 100);
  }

  private async extractDominantTopics(events: any[]): Promise<any[]> {
    // Simple topic extraction based on common words
    const wordFreq: Record<string, number> = {};
    
    events.forEach(event => {
      const words = event.text.toLowerCase().split(/\s+/);
      words.forEach((word: string) => {
        if (word.length > 3 && !this.isStopWord(word)) {
          wordFreq[word] = (wordFreq[word] || 0) + 1;
        }
      });
    });

    // Get top 5 topics
    const sortedTopics = Object.entries(wordFreq)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([word, freq]) => ({
        id: `t_${word}`,
        name: word,
        weight: freq / events.length
      }));

    return sortedTopics;
  }

  private getSampleTexts(events: any[]): any[] {
    // Get representative sample texts
    const samples = events
      .sort((a, b) => (b.sentiment || 0) - (a.sentiment || 0))
      .slice(0, 3)
      .map(event => ({
        text: event.text.substring(0, 200),
        sentiment: event.sentiment || 0
      }));

    return samples;
  }

  private calculateVelocity(events: any[]): number {
    if (events.length < 2) return 0;

    const timeSpan = events[events.length - 1].timestamp.getTime() - events[0].timestamp.getTime();
    const eventRate = events.length / (timeSpan / (60 * 60 * 1000)); // events per hour
    
    // Normalize to 0-1 scale
    return Math.min(eventRate / 100, 1);
  }

  private async detectSurgeType(events: any[]): Promise<'spike' | 'shift' | 'stream'> {
    // Convert events to trend data
    const trendData = events.map((event, index) => ({
      timestamp: event.timestamp.getTime(),
      value: event.sentiment || 0,
    }));

    // Detect spike
    const spikeDetection = this.trendDetector.detectSpike(trendData);
    if (spikeDetection.isSpike) {
      return 'spike';
    }

    // Detect shift (simplified)
    if (events.length > 10) {
      const firstHalf = events.slice(0, Math.floor(events.length / 2));
      const secondHalf = events.slice(Math.floor(events.length / 2));
      
      const firstAvg = firstHalf.reduce((sum, e) => sum + (e.sentiment || 0), 0) / firstHalf.length;
      const secondAvg = secondHalf.reduce((sum, e) => sum + (e.sentiment || 0), 0) / secondHalf.length;
      
      if (Math.abs(secondAvg - firstAvg) > 0.3) {
        return 'shift';
      }
    }

    // Default to stream
    return 'stream';
  }

  private detectLanguage(text: string): string {
    // Simple language detection
    const chineseChars = text.match(/[\u4e00-\u9fff]/g);
    const englishChars = text.match(/[a-zA-Z]/g);
    
    if (chineseChars && chineseChars.length > (englishChars?.length || 0)) {
      return 'zh';
    }
    return 'en';
  }

  private isStopWord(word: string): boolean {
    const stopWords = [
      'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by',
      'this', 'that', 'these', 'those', 'a', 'an', 'is', 'are', 'was', 'were',
      'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'will',
      'would', 'could', 'should', 'may', 'might', 'must', 'can', '的', '了', '在',
      '是', '我', '你', '他', '她', '它', '我们', '你们', '他们', '这', '那'
    ];
    
    return stopWords.includes(word);
  }
}

export const perceptionEngine = new PerceptionEngine();