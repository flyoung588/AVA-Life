import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { evolutionEngine } from '../services/evolution/evolutionEngine.js';
import { logger } from '../utils/logger';
import { z } from 'zod';

const feedbackSchema = z.object({
  publishResult: z.object({
    publishId: z.string(),
    platformId: z.string(),
    success: z.boolean(),
  }),
  candidateMeta: z.object({}).passthrough(),
  feedbackMetrics: z.object({
    impressions: z.number().int().min(0).optional().default(0),
    likes: z.number().int().min(0).optional().default(0),
    shares: z.number().int().min(0).optional().default(0),
    comments: z.number().int().min(0).optional().default(0),
    sentimentScore: z.number().min(0).max(1).optional().default(0.5),
    resonanceScore: z.number().min(0).max(1).optional().default(0.5),
  }),
});

const historyQuerySchema = z.object({
  type: z.enum(['fragment_priority', 'persona_vector']).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

export async function evolutionRoutes(fastify: FastifyInstance) {
  // Ingest feedback for evolution
  fastify.post('/evolution/ingest_feedback', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = feedbackSchema.parse(request.body);
      
      await evolutionEngine.ingestFeedback(
        data.publishResult as any,
        data.candidateMeta,
        data.feedbackMetrics as any
      );
      
      reply.code(200).send({ 
        status: 'ok', 
        message: 'Feedback ingested for evolution successfully' 
      });
    } catch (error) {
      logger.error('Error ingesting feedback for evolution:', error);
      reply.code(400).send({ error: 'Failed to ingest feedback for evolution' });
    }
  });

  // Get evolution history
  fastify.get('/evolution/history', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const query = historyQuerySchema.parse(request.query);
      const history = await evolutionEngine.getEvolutionHistory(
        query.type,
        query.limit
      );
      
      reply.code(200).send(history);
    } catch (error) {
      logger.error('Error getting evolution history:', error);
      reply.code(400).send({ error: 'Failed to get evolution history' });
    }
  });

  // Get evolution metrics
  fastify.get('/evolution/metrics', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const query = historyQuerySchema.parse(request.query);
      const stats = await evolutionEngine.getEvolutionStats();
      
      let metrics: any;
      if (query.type === 'fragment_priority') {
        metrics = {
          type: 'fragment_priority',
          totalUpdates: stats.fragmentUpdates,
          averageDelta: stats.averageDelta,
          recentActivity: stats.recentActivity
        };
      } else if (query.type === 'persona_vector') {
        metrics = {
          type: 'persona_vector',
          totalUpdates: stats.personaUpdates,
          averageDelta: stats.averageDelta,
          recentActivity: stats.recentActivity
        };
      } else {
        metrics = stats;
      }
      
      reply.code(200).send(metrics);
    } catch (error) {
      logger.error('Error getting evolution metrics:', error);
      reply.code(400).send({ error: 'Failed to get evolution metrics' });
    }
  });
}