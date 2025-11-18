import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { publisher } from '../services/publisher/publisher';
import { feedbackCollector } from '../services/publisher/feedbackCollector';
import { logger } from '../utils/logger';
import { z } from 'zod';

const publishSchema = z.object({
  candidateId: z.string().uuid(),
  platform: z.string(),
  metadata: z.object({}).passthrough().optional(),
});

const batchPublishSchema = z.object({
  candidateIds: z.array(z.string().uuid()),
  platform: z.string(),
  abTestConfig: z.object({
    testName: z.string(),
    variants: z.array(z.string())
  }),
});

const feedbackSchema = z.object({
  contentId: z.string(),
  platform: z.string(),
  impressions: z.number().int().min(0),
  likes: z.number().int().min(0),
  shares: z.number().int().min(0),
  comments: z.number().int().min(0),
  rawData: z.object({}).passthrough().optional(),
  timestamp: z.string().datetime(),
});

const metricsQuerySchema = z.object({
  publish_id: z.string(),
});

const feedbackHistoryQuerySchema = z.object({
  platform: z.string().optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

export async function publisherRoutes(fastify: FastifyInstance) {
  // Publish content
  fastify.post('/publisher/publish', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = publishSchema.parse(request.body);
      
      const result = await publisher.publish({
        candidateId: data.candidateId,
        platform: data.platform,
        metadata: data.metadata
      });
      
      reply.code(200).send(result);
    } catch (error) {
      logger.error('Error publishing content:', error);
      reply.code(400).send({ error: 'Failed to publish content' });
    }
  });

  // Batch publish for A/B testing
  fastify.post('/publisher/batch-publish', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = batchPublishSchema.parse(request.body);
      
      const result = await publisher.batchPublish(
        data.candidateIds,
        data.platform,
        {
          testName: data.abTestConfig.testName,
          variants: data.abTestConfig.variants
        }
      );
      
      reply.code(200).send(result);
    } catch (error) {
      logger.error('Error batch publishing content:', error);
      reply.code(400).send({ error: 'Failed to batch publish content' });
    }
  });

  // Get publish metrics
  fastify.get('/publisher/metrics/:publish_id', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const query = metricsQuerySchema.parse(request.params);
      
      const publishResult = await publisher.getPublishStatus(query.publish_id);
      
      reply.code(200).send({
        status: publishResult.status,
        url: publishResult.url
      });
    } catch (error) {
      logger.error('Error getting publish metrics:', error);
      reply.code(400).send({ error: 'Failed to get publish metrics' });
    }
  });

  // Ingest feedback
  fastify.post('/publisher/feedback', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = feedbackSchema.parse(request.body);
      
      await feedbackCollector.ingestFeedback({
        contentId: data.contentId,
        platform: data.platform,
        impressions: data.impressions,
        likes: data.likes,
        shares: data.shares,
        comments: data.comments,
        rawData: data.rawData,
        timestamp: data.timestamp ? new Date(data.timestamp) : new Date()
      });
      
      reply.code(200).send({ 
        status: 'ok', 
        message: 'Feedback ingested successfully' 
      });
    } catch (error) {
      logger.error('Error ingesting feedback:', error);
      reply.code(400).send({ error: 'Failed to ingest feedback' });
    }
  });

  // Get feedback history
  fastify.get('/publisher/feedback/history', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const query = feedbackHistoryQuerySchema.parse(request.query);
      
      const history = await feedbackCollector.getFeedbackHistory(
        query.platform,
        query.limit
      );
      
      reply.code(200).send(history);
    } catch (error) {
      logger.error('Error getting feedback history:', error);
      reply.code(400).send({ error: 'Failed to get feedback history' });
    }
  });

  // Get platform metrics
  fastify.get('/publisher/platform/:platform/metrics', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const platform = (request.params as any).platform as string;
      const timeRange = (request.query as any).time_range as string || '7d';
      
      const metrics = await feedbackCollector.getPlatformMetrics(platform, timeRange);
      
      reply.code(200).send(metrics);
    } catch (error) {
      logger.error('Error getting platform metrics:', error);
      reply.code(400).send({ error: 'Failed to get platform metrics' });
    }
  });
}