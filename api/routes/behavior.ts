import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { behaviorLayer } from '../services/behavior/behaviorLayer.js';
import { outcomePredictor } from '../services/behavior/outcomePredictor.js';
import { logger } from '../utils/logger.js';
import { z } from 'zod';
import { UserContext } from '../../shared/types.js';

const generateSchema = z.object({
  personaId: z.string().uuid().optional(),
  perceptionId: z.string().uuid().optional(),
  userContext: z.object({}).passthrough().optional(),
  platform: z.string(),
  numCandidates: z.number().int().min(1).max(10).optional(),
});

const scoreSchema = z.object({
  content: z.string(),
  metadata: z.object({}).passthrough().optional(),
});

export async function behaviorRoutes(fastify: FastifyInstance) {
  // Generate behavior candidates
  fastify.post('/behavior/generate', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = generateSchema.parse(request.body);
      
      const candidates = await behaviorLayer.generateCandidates({
        personaId: data.personaId,
        perceptionId: data.perceptionId,
        userContext: data.userContext as unknown as UserContext,
        platform: data.platform,
        numCandidates: data.numCandidates || 3,
      });

      reply.code(200).send({ candidates });
    } catch (error) {
      logger.error('Error generating behavior candidates:', error);
      reply.code(400).send({ error: 'Failed to generate behavior candidates' });
    }
  });

  // Score a single candidate
  fastify.post('/behavior/score', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const data = scoreSchema.parse(request.body);
      
      const candidate = {
        id: 'manual_scoring',
        content: data.content,
        metadata: data.metadata,
      };

      const scoredCandidate = await behaviorLayer.scoreCandidate(candidate);
      
      reply.code(200).send({ 
        score: scoredCandidate.score,
        factors: scoredCandidate.factors,
        safety: behaviorLayer.applySafetyFilters(data.content),
      });
    } catch (error) {
      logger.error('Error scoring candidate:', error);
      reply.code(400).send({ error: 'Failed to score candidate' });
    }
  });

  // Get safety check for content
  fastify.post('/behavior/safety-check', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { content } = request.body as { content: string };
      
      if (!content) {
        reply.code(400).send({ error: 'Content is required' });
        return;
      }

      const safety = behaviorLayer.applySafetyFilters(content);
      
      reply.code(200).send(safety);
    } catch (error) {
      logger.error('Error checking content safety:', error);
      reply.code(400).send({ error: 'Failed to check content safety' });
    }
  });
}