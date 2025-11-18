import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { perceptionEngine } from '../services/perception/perceptionEngine.js';
import { logger } from '../utils/logger.js';
import { z } from 'zod';

const ingestSchema = z.object({
  platform: z.string(),
  text: z.string(),
  timestamp: z.string().datetime().optional(),
  metadata: z.object({}).passthrough().optional(),
  userId: z.string().uuid().optional(),
});

const historyQuerySchema = z.object({
  from: z.string().datetime(),
  to: z.string().datetime(),
});

export async function perceptionRoutes(fastify: FastifyInstance) {
  // Ingest perception data
  fastify.post('/perception/ingest', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = ingestSchema.parse(request.body);
      
      await perceptionEngine.ingest({
        platform: data.platform,
        text: data.text,
        timestamp: data.timestamp ? new Date(data.timestamp) : undefined,
        metadata: data.metadata,
        userId: data.userId,
      });

      reply.code(200).send({ status: 'ok', message: 'Perception data ingested successfully' });
    } catch (error) {
      logger.error('Error ingesting perception data:', error);
      reply.code(400).send({ error: 'Failed to ingest perception data' });
    }
  });

  // Get latest perception vector
  fastify.get('/perception/latest', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const latestVector = await perceptionEngine.getLatestPerceptionVector();
      
      if (!latestVector) {
        reply.code(404).send({ error: 'No perception data available' });
        return;
      }

      reply.code(200).send(latestVector);
    } catch (error) {
      logger.error('Error getting latest perception vector:', error);
      reply.code(500).send({ error: 'Failed to get latest perception vector' });
    }
  });

  // Get perception history
  fastify.get('/perception/history', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const query = historyQuerySchema.parse(request.query);
      const from = new Date(query.from);
      const to = new Date(query.to);

      if (from >= to) {
        reply.code(400).send({ error: 'From date must be before to date' });
        return;
      }

      const history = await perceptionEngine.getPerceptionHistory(from, to);
      reply.code(200).send(history);
    } catch (error) {
      logger.error('Error getting perception history:', error);
      reply.code(400).send({ error: 'Invalid query parameters' });
    }
  });

  // Manual aggregation trigger (for testing)
  fastify.post('/perception/aggregate', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const vector = await perceptionEngine.aggregatePerceptionVector();
      reply.code(200).send(vector);
    } catch (error) {
      logger.error('Error aggregating perception vector:', error);
      reply.code(500).send({ error: 'Failed to aggregate perception vector' });
    }
  });
}