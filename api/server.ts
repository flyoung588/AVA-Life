import Fastify from 'fastify';
import cors from '@fastify/cors';
import { logger } from './utils/logger.js';
import { personaRoutes } from './routes/persona.js';
import { publisherRoutes } from './routes/publisher.js';
import { evolutionRoutes } from './routes/evolution.js';
import { behaviorRoutes } from './routes/behavior.js';
import { metricsRoutes } from './routes/metrics.js';
import { perceptionRoutes } from './routes/perception.js';

const fastify = Fastify({
  logger: false
});

async function setupServer() {
  // Register CORS
  await fastify.register(cors, {
    origin: true,
    credentials: true
  });

  // Health check endpoint
  fastify.get('/health', async (request, reply) => {
    return { status: 'ok', timestamp: new Date().toISOString() };
  });

  // Register routes
  await fastify.register(personaRoutes);
  await fastify.register(publisherRoutes);
  await fastify.register(evolutionRoutes);
  await fastify.register(behaviorRoutes);
  await fastify.register(metricsRoutes);
  await fastify.register(perceptionRoutes);

  // Error handler
  fastify.setErrorHandler((error, request, reply) => {
    logger.error('Unhandled error:', error);
    reply.code(500).send({ 
      error: 'Internal server error',
      message: (error as Error).message 
    });
  });
}

// Start server
const start = async () => {
  try {
    await setupServer();
    
    const port = process.env.PORT ? parseInt(process.env.PORT) : 3000;
    const host = process.env.HOST || '0.0.0.0';
    
    await fastify.listen({ port, host });
    logger.info(`Server started on ${host}:${port}`);
  } catch (error) {
    logger.error('Error starting server:', error);
    process.exit(1);
  }
};

start();