import { prisma } from '../../config/database.js';
import { redis } from '../../config/redis.js';
import { logger } from '../../utils/logger.js';
import { embeddingService } from '../perception/embeddingService.js';
import { BehaviorCandidate } from '../../../shared/types.js';

export interface FeedbackData {
  contentId: string;
  platform: string;
  impressions: number;
  likes: number;
  shares: number;
  comments: number;
  rawData?: any;
  timestamp?: Date;
}

export class FeedbackCollector {
  private feedbackQueue = 'feedback:queue';

  constructor() {
    this.processFeedbackQueue();
  }

  /**
   * Ingest feedback from platform webhooks
   */
  async ingestFeedback(data: FeedbackData): Promise<void> {
    try {
      logger.info(`Ingesting feedback for content ${data.contentId} from ${data.platform}`);

      // Add to processing queue
      await redis.lpush(this.feedbackQueue, JSON.stringify(data));

      // Process immediately for real-time updates
      await this.processFeedback(data);

      logger.info(`Feedback ingested successfully for ${data.contentId}`);
    } catch (error) {
      logger.error('Error ingesting feedback:', error);
      throw error;
    }
  }

  /**
   * Collect feedback from platforms
   */
  async collectFromPlatform(platform: string, contentIds: string[]): Promise<FeedbackData[]> {
    try {
      logger.info(`Collecting feedback from ${platform} for ${contentIds.length} contents`);

      // In a real implementation, this would call platform APIs
      const feedbackData: FeedbackData[] = [];

      for (const contentId of contentIds) {
        const mockFeedback: FeedbackData = {
          contentId,
          platform,
          impressions: Math.floor(Math.random() * 5000) + 100,
          likes: Math.floor(Math.random() * 200) + 10,
          shares: Math.floor(Math.random() * 100) + 5,
          comments: Math.floor(Math.random() * 80) + 3,
          timestamp: new Date()
        };

        feedbackData.push(mockFeedback);
      }

      // Store feedback
      await Promise.all(feedbackData.map(feedback => this.ingestFeedback(feedback)));

      return feedbackData;
    } catch (error) {
      logger.error('Error collecting feedback from platform:', error);
      throw error;
    }
  }

  /**
   * Analyze sentiment of comments
   */
  async analyzeCommentSentiment(comments: string[]): Promise<{
    averageSentiment: number;
    sentimentDistribution: Record<string, number>;
  }> {
    try {
      if (comments.length === 0) {
        return {
          averageSentiment: 0.5,
          sentimentDistribution: { positive: 0, negative: 0, neutral: 0 }
        };
      }

      const sentiments = await Promise.all(
        comments.map(comment => embeddingService.analyzeSentiment(comment))
      );

      const scores = sentiments.map(s => s.score);
      const averageSentiment = scores.reduce((a, b) => a + b, 0) / scores.length;

      const distribution = {
        positive: sentiments.filter(s => s.label === 'POSITIVE').length / sentiments.length,
        negative: sentiments.filter(s => s.label === 'NEGATIVE').length / sentiments.length,
        neutral: sentiments.filter(s => s.score > 0.4 && s.score < 0.6).length / sentiments.length
      };

      return {
        averageSentiment,
        sentimentDistribution: distribution
      };
    } catch (error) {
      logger.error('Error analyzing comment sentiment:', error);
      return {
        averageSentiment: 0.5,
        sentimentDistribution: { positive: 0, negative: 0, neutral: 1 }
      };
    }
  }

  /**
   * Calculate resonance score based on feedback
   */
  calculateResonanceScore(feedback: FeedbackData): number {
    try {
      // Simple resonance calculation
      // In a real implementation, this would be more sophisticated
      const engagementRate = (feedback.likes + feedback.shares + feedback.comments) / Math.max(feedback.impressions, 1);
      const commentToLikeRatio = feedback.comments / Math.max(feedback.likes, 1);
      const shareToLikeRatio = feedback.shares / Math.max(feedback.likes, 1);

      // Weighted resonance score
      const resonanceScore = (
        engagementRate * 0.5 +
        commentToLikeRatio * 0.3 +
        shareToLikeRatio * 0.2
      );

      return Math.max(0, Math.min(1, resonanceScore));
    } catch (error) {
      logger.error('Error calculating resonance score:', error);
      return 0;
    }
  }

  /**
   * Get feedback for specific content
   */
  async getFeedback(contentId: string): Promise<any> {
    try {
      const feedback = await prisma.feedback.findFirst({
        where: { contentId },
        orderBy: { collectedAt: 'desc' }
      });

      return feedback;
    } catch (error) {
      logger.error('Error getting feedback:', error);
      return null;
    }
  }

  /**
   * Get platform metrics
   */
  async getPlatformMetrics(platform: string, timeRange: string = '7d'): Promise<any> {
    try {
      const now = new Date();
      let startDate: Date;
      
      switch (timeRange) {
        case '1d':
          startDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
          break;
        case '7d':
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case '30d':
          startDate = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          break;
        default:
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      }

      const feedback = await prisma.feedback.findMany({
        where: {
          platform,
          collectedAt: {
            gte: startDate
          }
        }
      });

      if (feedback.length === 0) {
        return {
          platform,
          timeRange,
          totalContent: 0,
          totalImpressions: 0,
          totalLikes: 0,
          totalShares: 0,
          totalComments: 0,
          averageResonanceScore: 0,
          averageSentimentScore: 0,
          topPerformingContent: []
        };
      }

      const totalContent = feedback.length;
      const totalImpressions = feedback.reduce((sum, f) => sum + f.impressions, 0);
      const totalLikes = feedback.reduce((sum, f) => sum + f.likes, 0);
      const totalShares = feedback.reduce((sum, f) => sum + f.shares, 0);
      const totalComments = feedback.reduce((sum, f) => sum + f.comments, 0);
      const averageResonanceScore = feedback.reduce((sum, f) => sum + (f.resonanceScore || 0), 0) / totalContent;
      const averageSentimentScore = feedback.reduce((sum, f) => sum + (f.sentimentScore || 0.5), 0) / totalContent;

      // Get top performing content by resonance score
      const topPerformingContent = feedback
        .sort((a, b) => (b.resonanceScore || 0) - (a.resonanceScore || 0))
        .slice(0, 5)
        .map(f => ({
          contentId: f.contentId,
          resonanceScore: f.resonanceScore,
          impressions: f.impressions,
          likes: f.likes,
          shares: f.shares,
          comments: f.comments
        }));

      return {
        platform,
        timeRange,
        totalContent,
        totalImpressions,
        totalLikes,
        totalShares,
        totalComments,
        averageResonanceScore,
        averageSentimentScore,
        engagementRate: totalContent > 0 ? (totalLikes + totalShares + totalComments) / totalImpressions : 0,
        topPerformingContent
      };
    } catch (error) {
      logger.error('Error getting platform metrics:', error);
      return {
        platform,
        timeRange,
        totalContent: 0,
        totalImpressions: 0,
        totalLikes: 0,
        totalShares: 0,
        totalComments: 0,
        averageResonanceScore: 0,
        averageSentimentScore: 0,
        topPerformingContent: []
      };
    }
  }

  /**
   * Get feedback history
   */
  async getFeedbackHistory(
    platform?: string,
    limit: number = 50
  ): Promise<any[]> {
    try {
      const where: any = {};
      if (platform) {
        where.platform = platform;
      }

      const feedback = await prisma.feedback.findMany({
        where,
        orderBy: { collectedAt: 'desc' },
        take: limit
      });

      return feedback;
    } catch (error) {
      logger.error('Error getting feedback history:', error);
      return [];
    }
  }

  /**
   * Process feedback queue
   */
  private async processFeedbackQueue(): Promise<void> {
    try {
      while (true) {
        const item = await redis.brpop(this.feedbackQueue, 5);
        if (!item) continue;

        const feedbackData: FeedbackData = JSON.parse(item[1]);
        await this.processFeedback(feedbackData);
      }
    } catch (error) {
      logger.error('Error processing feedback queue:', error);
      // Continue processing even if there's an error
      setTimeout(() => this.processFeedbackQueue(), 1000);
    }
  }

  private async processFeedback(data: FeedbackData): Promise<void> {
    try {
      // Calculate resonance score
      const resonanceScore = this.calculateResonanceScore(data);

      // Analyze sentiment if comments are available
      let sentimentScore = 0.5;
      if (data.rawData?.comments) {
        const sentimentAnalysis = await this.analyzeCommentSentiment(data.rawData.comments);
        sentimentScore = sentimentAnalysis.averageSentiment;
      }

      // Store feedback in database
      await prisma.feedback.create({
        data: {
          contentId: data.contentId,
          platform: data.platform,
          impressions: data.impressions,
          likes: data.likes,
          shares: data.shares,
          comments: data.comments,
          sentimentScore,
          resonanceScore,
          rawData: data.rawData || {},
          collectedAt: data.timestamp || new Date()
        }
      });

      logger.debug(`Processed feedback for ${data.contentId}: resonance=${resonanceScore}, sentiment=${sentimentScore}`);
    } catch (error) {
      logger.error('Error processing feedback:', error);
    }
  }
}

export const feedbackCollector = new FeedbackCollector();