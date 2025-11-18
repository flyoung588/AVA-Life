import { prisma } from '../../config/database.js';
import { redis } from '../../config/redis.js';
import { logger } from '../../utils/logger.js';
import { PersonaKernelService } from '../persona/personaKernelService.js';
import { templateEngine } from '../behavior/templateEngine.js';
import { outcomePredictor } from '../behavior/outcomePredictor.js';
import { EvolutionUpdate, FeedbackMetrics } from '../../../shared/types.js';

export interface EvolutionConfig {
  shortTermWindow: number; // hours
  longTermWindow: number; // days
  learningRateShort: number;
  learningRateLong: number;
  maxDelta: number;
  baselineWinRate: number;
}

export class EvolutionEngine {
  private config: EvolutionConfig = {
    shortTermWindow: 24, // 24 hours
    longTermWindow: 7,   // 7 days
    learningRateShort: 0.1,
    learningRateLong: 0.01,
    maxDelta: 0.1,
    baselineWinRate: 0.6
  };

  async ingestFeedback(
    publishResult: { publishId: string; platformId: string; success: boolean },
    candidateMeta: any,
    feedbackMetrics: FeedbackMetrics
  ): Promise<void> {
    try {
      logger.info('Ingesting feedback for evolution', { publishResult, feedbackMetrics });

      // Store feedback data
      await prisma.feedback.create({
        data: {
          contentId: publishResult.publishId,
          platform: publishResult.platformId,
          impressions: feedbackMetrics.impressions,
          likes: feedbackMetrics.likes,
          shares: feedbackMetrics.shares,
          comments: feedbackMetrics.comments,
          sentimentScore: feedbackMetrics.sentimentScore,
          resonanceScore: feedbackMetrics.resonanceScore,
          rawData: candidateMeta as any,
          collectedAt: new Date()
        }
      });

      // Trigger evolution analysis
      await this.analyzeAndEvolve(feedbackMetrics);

      logger.info('Feedback ingested successfully');
    } catch (error) {
      logger.error('Error ingesting feedback:', error);
      throw error;
    }
  }

  async getEvolutionHistory(type?: string, limit: number = 50): Promise<any[]> {
    try {
      const where = type ? { type } : {};
      const history = await prisma.evolutionLog.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: limit
      });

      return history.map(h => ({
        id: h.id,
        type: h.type,
        entityId: h.entityId,
        field: h.field,
        oldValue: h.oldValue,
        newValue: h.newValue,
        delta: h.delta,
        reason: h.reason,
        createdAt: h.createdAt
      }));
    } catch (error) {
      logger.error('Error getting evolution history:', error);
      throw error;
    }
  }

  async getEvolutionMetrics(type?: string): Promise<any> {
    try {
      const history = await this.getEvolutionHistory(type, 100);
      const stats = await this.getEvolutionStats();
      
      return {
        history,
        stats,
        type: type || 'all'
      };
    } catch (error) {
      logger.error('Error getting evolution metrics:', error);
      throw error;
    }
  }

  async getEvolutionStats(): Promise<any> {
    try {
      const totalUpdates = await prisma.evolutionLog.count();
      const fragmentUpdates = await prisma.evolutionLog.count({ where: { type: 'fragment_priority' } });
      const personaUpdates = await prisma.evolutionLog.count({ where: { type: 'persona_vector' } });

      const recentEvolutions = await prisma.evolutionLog.findMany({
        orderBy: { createdAt: 'desc' },
        take: 10
      });

      const averageDelta = recentEvolutions.reduce((sum, e) => sum + Math.abs(e.delta), 0) / recentEvolutions.length;

      return {
        totalUpdates,
        fragmentUpdates,
        personaUpdates,
        averageDelta,
        recentActivity: recentEvolutions.length
      };
    } catch (error) {
      logger.error('Error getting evolution stats:', error);
      throw error;
    }
  }

  private async analyzeAndEvolve(feedbackMetrics: FeedbackMetrics): Promise<void> {
    try {
      // Analyze feedback and determine if evolution is needed
      const resonanceScore = feedbackMetrics.resonanceScore || 0;
      const engagementRate = (feedbackMetrics.likes + feedbackMetrics.shares + feedbackMetrics.comments) / Math.max(feedbackMetrics.impressions, 1);

      if (resonanceScore < 0.5 || engagementRate < 0.02) {
        await this.applyShortTermEvolution(feedbackMetrics);
      }

      if (resonanceScore < 0.3 || engagementRate < 0.01) {
        await this.applyLongTermEvolution(feedbackMetrics);
      }
    } catch (error) {
      logger.error('Error in analyzeAndEvolve:', error);
      throw error;
    }
  }

  private async applyShortTermEvolution(feedbackMetrics: FeedbackMetrics): Promise<void> {
    try {
      logger.info('Applying short-term evolution');

      // Get recent performance data
      const recentFeedback = await this.getRecentFeedback();
      const performanceTrend = this.calculatePerformanceTrend(recentFeedback);

      // Apply small adjustments to persona vectors based on performance
      if (performanceTrend.averageResonanceScore < 0.4) {
        const personaService = new PersonaKernelService();
        
        // Adjust empathy and warmth based on feedback
        const update: EvolutionUpdate = {
          type: 'persona_vector',
          entityId: 'default',
          field: 'affect_vector.empathy',
          oldValue: 0.75,
          newValue: 0.8,
          delta: 0.05,
          reason: 'Low resonance score feedback'
        };

        await personaService.applyEvolution(update);
      }
    } catch (error) {
      logger.error('Error applying short-term evolution:', error);
      throw error;
    }
  }

  private async applyLongTermEvolution(feedbackMetrics: FeedbackMetrics): Promise<void> {
    try {
      logger.info('Applying long-term evolution');

      // Get long-term performance data
      const longTermStats = await this.getLongTermStats();
      const performanceTrend = longTermStats.averageResonanceScore;
      const engagementTrend = longTermStats.averageEngagement;

      // Update persona vectors based on trends
      const personaService = new PersonaKernelService();
      const currentPersona = await personaService.getCurrentPersona();
      const updates = this.calculatePersonaUpdates(currentPersona as any, performanceTrend, engagementTrend);

      for (const update of updates) {
        await personaService.applyEvolution({ ...update, entityId: 'default' });
      }
    } catch (error) {
      logger.error('Error applying long-term evolution:', error);
      throw error;
    }
  }

  private async getRecentFeedback(): Promise<any[]> {
    const since = new Date(Date.now() - this.config.shortTermWindow * 60 * 60 * 1000);
    return await prisma.feedback.findMany({
      where: { collectedAt: { gte: since } },
      orderBy: { collectedAt: 'desc' }
    });
  }

  private async getLongTermStats(): Promise<any> {
    const since = new Date(Date.now() - this.config.longTermWindow * 24 * 60 * 60 * 1000);
    const feedback = await prisma.feedback.findMany({
      where: { collectedAt: { gte: since } }
    });

    const totalImpressions = feedback.reduce((sum, f) => sum + f.impressions, 0);
    const totalEngagement = feedback.reduce((sum, f) => {
      return sum + f.likes + f.shares + f.comments;
    }, 0);

    const averageResonanceScore = feedback.reduce((sum, f) => {
      return sum + (f.resonanceScore || 0.5);
    }, 0) / feedback.length;

    return {
      totalFeedback: feedback.length,
      averageResonanceScore,
      averageEngagement: totalEngagement / Math.max(totalImpressions, 1),
      totalImpressions,
      totalEngagement
    };
  }

  private calculatePerformanceTrend(feedback: any[]): any {
    if (feedback.length === 0) {
      return { averageResonanceScore: 0.5, averageEngagement: 0.02 };
    }

    const totalImpressions = feedback.reduce((sum, f) => sum + (f.metrics as any).impressions, 0);
    const totalEngagement = feedback.reduce((sum, f) => {
      const m = f.metrics as any;
      return sum + m.likes + m.shares + m.comments;
    }, 0);

    const averageResonanceScore = feedback.reduce((sum, f) => {
      const m = f.metrics as any;
      return sum + (m.resonanceScore || 0.5);
    }, 0) / feedback.length;

    return {
      averageResonanceScore,
      averageEngagement: totalEngagement / Math.max(totalImpressions, 1)
    };
  }

  private calculatePersonaUpdates(currentPersona: any, performanceTrend: number, engagementTrend: number): EvolutionUpdate[] {
    const updates: EvolutionUpdate[] = [];

    if (performanceTrend < 0.4) {
      updates.push({
        type: 'persona_vector',
        entityId: 'default',
        field: 'affect_vector.empathy',
        oldValue: 0.75,
        newValue: 0.85,
        delta: 0.1,
        reason: 'Low performance trend'
      });
    }

    if (engagementTrend < 0.015) {
      updates.push({
        type: 'persona_vector',
        entityId: 'default',
        field: 'value_vector.prioritize_resonance',
        oldValue: 0.85,
        newValue: 0.9,
        delta: 0.05,
        reason: 'Low engagement trend'
      });
    }

    return updates;
  }
}

export const evolutionEngine = new EvolutionEngine();