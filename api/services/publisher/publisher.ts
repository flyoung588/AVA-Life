import { prisma } from '../../config/database.js';
import { redis } from '../../config/redis.js';
import { logger } from '../../utils/logger.js';
import { PlatformAdapter, MockPlatformAdapter, TwitterAdapter, WeiboAdapter } from './platformAdapters.js';
import { embeddingService } from '../perception/embeddingService.js';
import { BehaviorCandidate } from '../../../shared/types.js';

export interface PublishRequest {
  candidateId: string;
  platform: string;
  metadata?: any;
}

export interface PublishResult {
  publishId: string;
  platformId: string;
  success: boolean;
  url?: string;
  error?: string;
  candidate: BehaviorCandidate;
}

export class Publisher {
  private adapters: Map<string, PlatformAdapter> = new Map();
  private publishResults = new Map<string, PublishResult>();

  constructor() {
    this.initializeAdapters();
  }

  private initializeAdapters(): void {
    this.adapters.set('mock', new MockPlatformAdapter());
    this.adapters.set('twitter', new TwitterAdapter());
    this.adapters.set('weibo', new WeiboAdapter());
  }

  /**
   * Publish content to specified platform
   */
  async publish(request: PublishRequest): Promise<PublishResult> {
    try {
      logger.info(`Publishing candidate ${request.candidateId} to ${request.platform}`);

      // Get candidate from database
      const candidate = await prisma.behaviorCandidate.findUnique({
        where: { id: request.candidateId }
      });

      if (!candidate) {
        throw new Error(`Candidate ${request.candidateId} not found`);
      }

      // Get platform adapter
      const adapter = this.adapters.get(request.platform);
      if (!adapter) {
        throw new Error(`Platform ${request.platform} not supported`);
      }

      // Publish content
      const publishResult = await adapter.publish(candidate.content, request.metadata);

      if (!publishResult.success) {
        throw new Error(`Publishing failed: ${publishResult.error}`);
      }

      // Store publish result
      const result: PublishResult = {
        publishId: publishResult.publishId,
        platformId: publishResult.platformId,
        success: true,
        url: publishResult.url,
        candidate: {
          id: candidate.id,
          content: candidate.content,
          metadata: candidate.metadata as any,
          prediction: candidate.prediction as any,
        }
      };

      this.publishResults.set(publishResult.publishId, result);

      // Store in database
      await prisma.publishedContent.create({
        data: {
          candidateId: request.candidateId,
          platform: request.platform,
          platformId: publishResult.platformId,
          content: candidate.content,
          metadata: {
            ...request.metadata,
            url: publishResult.url,
            publishId: publishResult.publishId
          }
        }
      });

      logger.info(`Successfully published ${publishResult.publishId} to ${request.platform}`);

      return result;
    } catch (error) {
      logger.error('Error publishing content:', error);
      throw error;
    }
  }

  /**
   * Get publish status and metrics
   */
  async getPublishStatus(publishId: string): Promise<{
    status: string;
    metrics?: any;
    url?: string;
    error?: string;
  }> {
    try {
      const publishResult = this.publishResults.get(publishId);
      if (!publishResult) {
        // Check database
        const published = await prisma.publishedContent.findFirst({
          where: {
            metadata: {
              path: ['publishId'],
              equals: publishId
            }
          }
        });

        if (!published) {
          return { status: 'not_found' };
        }

        return {
          status: 'published',
          url: (published.metadata as any)?.url,
          metrics: await this.getMetrics(publishId)
        };
      }

      return {
        status: 'published',
        url: publishResult.url,
        metrics: await this.getMetrics(publishId)
      };
    } catch (error) {
      logger.error('Error getting publish status:', error);
      return { status: 'error', error: 'Failed to get publish status' };
    }
  }

  /**
   * Get metrics for published content
   */
  async getMetrics(publishId: string): Promise<any> {
    try {
      const publishResult = this.publishResults.get(publishId);
      if (!publishResult) {
        // Get from database
        const feedback = await prisma.feedback.findFirst({
          where: { contentId: publishId }
        });

        return feedback || null;
      }

      const adapter = this.adapters.get(publishResult.candidate.metadata?.platform || 'mock');
      if (!adapter) {
        return null;
      }

      const platformMetrics = await adapter.getMetrics(publishId);
      return platformMetrics;
    } catch (error) {
      logger.error('Error getting metrics:', error);
      return null;
    }
  }

  /**
   * Get supported platforms
   */
  getSupportedPlatforms(): string[] {
    return Array.from(this.adapters.keys());
  }

  /**
   * Batch publish for A/B testing
   */
  async batchPublish(
    candidateIds: string[],
    platform: string,
    abTestConfig?: {
      testName: string;
      variants: string[];
    }
  ): Promise<PublishResult[]> {
    const results: PublishResult[] = [];

    for (const candidateId of candidateIds) {
      try {
        const result = await this.publish({
          candidateId,
          platform,
          metadata: {
            abTest: abTestConfig,
            variant: abTestConfig?.variants[results.length] || 'control'
          }
        });
        results.push(result);
      } catch (error) {
        logger.error(`Error publishing candidate ${candidateId}:`, error);
        results.push({
          publishId: '',
          platformId: '',
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error',
          candidate: { id: candidateId } as BehaviorCandidate
        });
      }
    }

    return results;
  }
}

export const publisher = new Publisher();
