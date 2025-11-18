import * as winston from 'winston';
import { getEnvVar } from './env.js';

const logFormat = winston.format.combine(
  winston.format.timestamp(),
  winston.format.errors({ stack: true }),
  winston.format.json()
);

export const logger = winston.createLogger({
  level: getEnvVar('LOG_LEVEL', 'info'),
  format: logFormat,
  defaultMeta: { service: 'ava-life-engine' },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    }),
    new winston.transports.File({ filename: 'logs/error.log', level: 'error' }),
    new winston.transports.File({ filename: 'logs/combined.log' }),
  ],
});

// Create logs directory if it doesn't exist
import { mkdir } from 'fs/promises';
import { existsSync } from 'fs';

if (!existsSync('logs')) {
  mkdir('logs', { recursive: true }).catch(console.error);
}