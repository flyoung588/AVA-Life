import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { PersonaKernelService } from '../services/persona/personaKernelService';
import { logger } from '../utils/logger';
import { z } from 'zod';

const personaKernel = new PersonaKernelService();

const evolutionSchema = z.object({
  type: z.enum(['fragment_priority', 'persona_vector']),
  entityId: z.string().uuid(),
  field: z.string(),
  oldValue: z.number(),
  newValue: z.number(),
  delta: z.number(),
  reason: z.string(),
  feedbackId: z.string().uuid().optional(),
});

const rollbackSchema = z.object({
  version: z.string().uuid(),
});

export async function personaRoutes(fastify: FastifyInstance) {
  // Get current persona
  fastify.get('/persona/current', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const currentPersona = await personaKernel.getCurrentPersona();
      reply.code(200).send(currentPersona);
    } catch (error) {
      logger.error('Error getting current persona:', error);
      reply.code(500).send({ error: 'Failed to get current persona' });
    }
  });

  // Apply evolution update
  fastify.post('/persona/evolve', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const updateData = evolutionSchema.parse(request.body);
      const update = {
        type: updateData.type,
        entityId: updateData.entityId,
        field: updateData.field,
        oldValue: updateData.oldValue,
        newValue: updateData.newValue,
        delta: updateData.delta,
        reason: updateData.reason,
        feedbackId: updateData.feedbackId
      };
      const updatedPersona = await personaKernel.applyEvolution(update);
      
      reply.code(200).send({
        message: 'Persona evolution applied successfully',
        persona: updatedPersona,
      });
    } catch (error) {
      logger.error('Error applying persona evolution:', error);
      reply.code(400).send({ error: 'Failed to apply persona evolution' });
    }
  });

  // Get persona history
  fastify.get('/persona/history', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const limit = parseInt((request.query as any).limit) || 10;
      const history = await personaKernel.getPersonaHistory(limit);
      
      reply.code(200).send(history);
    } catch (error) {
      logger.error('Error getting persona history:', error);
      reply.code(500).send({ error: 'Failed to get persona history' });
    }
  });

  // Rollback persona to previous version
  fastify.post('/persona/rollback', async (request: FastifyRequest, reply: FastifyReply) => {
    try {
      const { version } = rollbackSchema.parse(request.body);
      const rolledBackPersona = await personaKernel.rollback(version);
      
      reply.code(200).send({
        message: 'Persona rolled back successfully',
        persona: rolledBackPersona,
      });
    } catch (error) {
      logger.error('Error rolling back persona:', error);
      reply.code(400).send({ error: 'Failed to rollback persona' });
    }
  });
}