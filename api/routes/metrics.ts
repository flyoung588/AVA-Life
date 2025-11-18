import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { metricsCollector } from '../services/metrics/metricsCollector.js';
import { logger } from '../utils/logger.js';
import { z } from 'zod';

const metricSchema = z.object({
  name: z.string(),
  value: z.number(),
  tags: z.object({}).passthrough().optional(),
});

export async function metricsRoutes(fastify: FastifyInstance) {
  // Get system metrics
  fastify.get('/metrics/system', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const metrics = await metricsCollector.getSystemMetrics();
      
      reply.code(200).send(metrics);
    } catch (error) {
      logger.error('Error getting system metrics:', error);
      reply.code(500).send({ error: 'Failed to get system metrics' });
    }
  });

  // Record custom metric
  fastify.post('/metrics/record', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = metricSchema.parse(request.body);
      
      await metricsCollector.recordMetric(data.name, data.value, data.tags as Record<string, string>);
      
      reply.code(200).send({ status: 'ok', message: 'Metric recorded successfully' });
    } catch (error) {
      logger.error('Error recording metric:', error);
      reply.code(400).send({ error: 'Failed to record metric' });
    }
  });

  // Clear metrics cache
  fastify.post('/metrics/clear-cache', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      await metricsCollector.clearCache();
      
      reply.code(200).send({ status: 'ok', message: 'Metrics cache cleared successfully' });
    } catch (error) {
      logger.error('Error clearing metrics cache:', error);
      reply.code(500).send({ error: 'Failed to clear metrics cache' });
    }
  });
}