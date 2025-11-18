import { prisma } from '../../config/database.js';
import { redis } from '../../config/redis.js';
import { logger } from '../../utils/logger.js';

export interface SystemMetrics {
  perception: {
    totalEvents: number;
    eventsPerHour: number;
    averageEmotionEnergy: number;
    topPlatforms: Array<{ platform: string; count: number }>;
  };
  persona: {
    currentVersion: number;
    totalSnapshots: number;
    averageVectorValues: Record<string, number>;
  };
  behavior: {
    totalCandidates: number;
    averagePredictionScore: number;
    topPerformingTemplates: Array<{ template: string; score: number }>;
  };
  publishing: {
    totalPublished: number;
    successRate: number;
    platformDistribution: Record<string, number>;
  };
  feedback: {
    totalFeedback: number;
    averageResonanceScore: number;
    averageEngagement: number;
  };
  evolution: {
    totalUpdates: number;
    recentUpdates: number;
    averageDelta: number;
  };
}

export class MetricsCollector {
  private metricsKey = 'metrics:system';
  private cacheExpiry = 300; // 5 minutes

  /**
   * Get comprehensive system metrics
   */
  async getSystemMetrics(): Promise<SystemMetrics> {
    try {
      // Check cache first
      const cached = await redis.get(this.metricsKey);
      if (cached) {
        return JSON.parse(cached);
      }

      // Collect all metrics
      const metrics: SystemMetrics = {
        perception: await this.getPerceptionMetrics(),
        persona: await this.getPersonaMetrics(),
        behavior: await this.getBehaviorMetrics(),
        publishing: await this.getPublishingMetrics(),
        feedback: await this.getFeedbackMetrics(),
        evolution: await this.getEvolutionMetrics(),
      };

      // Cache results
      await redis.setex(this.metricsKey, this.cacheExpiry, JSON.stringify(metrics));

      return metrics;
    } catch (error) {
      logger.error('Error getting system metrics:', error);
      throw error;
    }
  }

  /**
   * Get perception metrics
   */
  private async getPerceptionMetrics(): Promise<SystemMetrics['perception']> {
    const totalEvents = await prisma.perceptionEvent.count();
    const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
    
    const recentEvents = await prisma.perceptionEvent.findMany({
      where: {
        timestamp: {
          gte: oneHourAgo
        }
      }
    });

    const eventsPerHour = recentEvents.length;
    const averageEmotionEnergy = recentEvents.length > 0
      ? recentEvents.reduce((sum: number, event: any) => sum + (event.sentiment || 0), 0) / recentEvents.length
      : 0;

    const platformStats = await prisma.perceptionEvent.groupBy({
      by: ['platform'],
      _count: {
        platform: true
      },
      orderBy: {
        _count: {
          platform: 'desc'
        }
      },
      take: 5
    });

    const topPlatforms = platformStats.map((stat: any) => ({
      platform: stat.platform,
      count: stat._count.platform
    }));

    return {
      totalEvents,
      eventsPerHour,
      averageEmotionEnergy,
      topPlatforms
    };
  }

  /**
   * Get persona metrics
   */
  private async getPersonaMetrics(): Promise<SystemMetrics['persona']> {
    const currentPersona = await prisma.personaState.findFirst({
      where: { isCurrent: true }
    });

    const totalSnapshots = await prisma.personaState.count();

    const averageVectorValues: Record<string, number> = {};
    if (currentPersona) {
      const languageVector = currentPersona.languageVector as any;
      const affectVector = currentPersona.affectVector as any;
      
      if (languageVector) {
        averageVectorValues.metaphorDensity = languageVector.metaphorDensity || 0;
        averageVectorValues.cadence = languageVector.cadence || 0;
        averageVectorValues.complexity = languageVector.complexity || 0;
      }
      
      if (affectVector) {
        averageVectorValues.empathy = affectVector.empathy || 0;
        averageVectorValues.warmth = affectVector.warmth || 0;
        averageVectorValues.containment = affectVector.containment || 0;
      }
    }

    return {
      currentVersion: currentPersona?.version || 0,
      totalSnapshots,
      averageVectorValues
    };
  }

  /**
   * Get behavior metrics
   */
  private async getBehaviorMetrics(): Promise<SystemMetrics['behavior']> {
    const totalCandidates = await prisma.behaviorCandidate.count();
    
    const candidates = await prisma.behaviorCandidate.findMany();

    const averagePredictionScore = candidates.length > 0
      ? candidates.reduce((sum: number, candidate: any) => {
          const prediction = candidate.prediction as any;
          return sum + (prediction?.resonanceScore || 0);
        }, 0) / candidates.length
      : 0;

    const templates = await prisma.strategyFragment.findMany({
      orderBy: { winRate: 'desc' },
      take: 5
    });

    const topPerformingTemplates = templates.map((template: any) => ({
      template: template.name,
      score: template.winRate
    }));

    return {
      totalCandidates,
      averagePredictionScore,
      topPerformingTemplates
    };
  }

  /**
   * Get publishing metrics
   */
  private async getPublishingMetrics(): Promise<SystemMetrics['publishing']> {
    const totalPublished = await prisma.publishedContent.count();
    const successfulPublishes = await prisma.publishedContent.count({
      where: {
        status: 'published'
      }
    });

    const successRate = totalPublished > 0 ? successfulPublishes / totalPublished : 0;

    const platformStats = await prisma.publishedContent.groupBy({
      by: ['platform'],
      _count: {
        platform: true
      }
    });

    const platformDistribution: Record<string, number> = {};
    platformStats.forEach((stat: any) => {
      platformDistribution[stat.platform] = stat._count.platform;
    });

    return {
      totalPublished,
      successRate,
      platformDistribution
    };
  }

  /**
   * Get feedback metrics
   */
  private async getFeedbackMetrics(): Promise<SystemMetrics['feedback']> {
    const totalFeedback = await prisma.feedback.count();
    
    const feedback = await prisma.feedback.findMany({
      where: {
        resonanceScore: {
          not: null
        }
      }
    });

    const averageResonanceScore = feedback.length > 0
      ? feedback.reduce((sum: number, f: any) => sum + (f.resonanceScore || 0), 0) / feedback.length
      : 0;

    const averageEngagement = feedback.length > 0
      ? feedback.reduce((sum: number, f: any) => {
          const engagement = (f.likes + f.shares + f.comments) / Math.max(f.impressions, 1);
          return sum + engagement;
        }, 0) / feedback.length
      : 0;

    return {
      totalFeedback,
      averageResonanceScore,
      averageEngagement
    };
  }

  /**
   * Get evolution metrics
   */
  private async getEvolutionMetrics(): Promise<SystemMetrics['evolution']> {
    const totalUpdates = await prisma.evolutionLog.count();
    
    const recentUpdates = await prisma.evolutionLog.count({
      where: {
        createdAt: {
          gte: new Date(Date.now() - 24 * 60 * 60 * 1000)
        }
      }
    });

    const recentLogs = await prisma.evolutionLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100
    });

    const averageDelta = recentLogs.length > 0
      ? recentLogs.reduce((sum: number, log: any) => sum + Math.abs(log.delta), 0) / recentLogs.length
      : 0;

    return {
      totalUpdates,
      recentUpdates,
      averageDelta
    };
  }

  /**
   * Clear metrics cache
   */
  async clearCache(): Promise<void> {
    await redis.del(this.metricsKey);
    logger.info('Metrics cache cleared');
  }

  /**
   * Record custom metric
   */
  async recordMetric(name: string, value: number, tags?: Record<string, string>): Promise<void> {
    const metric = {
      name,
      value,
      tags: tags || {},
      timestamp: new Date()
    };

    // Store in Redis for real-time monitoring
    const key = `metric:${name}:${Date.now()}`;
    await redis.setex(key, 3600, JSON.stringify(metric)); // Keep for 1 hour

    logger.debug(`Metric recorded: ${name}=${value}`);
  }
}

export const metricsCollector = new MetricsCollector();