import * as dotenv from 'dotenv';
import * as path from 'path';
import * as fs from 'fs';

// Automatically locate and load unified root .env
const possibleEnvPaths = [
  path.resolve(process.cwd(), '.env'),
  path.resolve(process.cwd(), '../../.env'),
  path.resolve(__dirname, '../../../.env'),
  path.resolve(__dirname, '../../.env'),
];
for (const envFile of possibleEnvPaths) {
  if (fs.existsSync(envFile)) {
    dotenv.config({ path: envFile });
    break;
  }
}
dotenv.config();

import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { ValidationPipe, Logger } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';


import { json, urlencoded } from 'express';

import { GlobalExceptionFilter } from './common/filters/global-exception.filter';

async function bootstrap() {
  const logger = new Logger('Bootstrap');
  const app = await NestFactory.create(AppModule);
  // Trust the private Docker proxy chain so request.ip reflects the actual visitor behind cloudflared.
  app.getHttpAdapter().getInstance().set('trust proxy', 'uniquelocal');

  // Increase payload limit for batch imports up to 100MB
  app.use(json({ limit: '100mb' }));
  app.use(urlencoded({ limit: '100mb', extended: true }));

  const port = process.env.PORT || 4000;
  const clientUrl = process.env.CLIENT_URL || 'http://localhost:3000';

  // Serve game assets statically with 1-year immutable cache
  const express = require('express');
  const possibleGameAssetsPaths = [
    path.resolve(__dirname, '../public/game-assets'),
    path.resolve(__dirname, '../../public/game-assets'),
    path.resolve(process.cwd(), 'apps/api/public/game-assets'),
    path.resolve(process.cwd(), 'apps/web/public/game-assets'),
  ];
  for (const p of possibleGameAssetsPaths) {
    if (fs.existsSync(p)) {
      app.use('/game-assets', express.static(p, {
        maxAge: '1y',
        immutable: true,
      }));
      break;
    }
  }

  // Also serve kid assets if requested
  const possibleKidPaths = [
    path.resolve(process.cwd(), 'apps/web/public/kid'),
    path.resolve(__dirname, '../../web/public/kid'),
    path.resolve(__dirname, '../../../apps/web/public/kid'),
    path.resolve(process.cwd(), 'public/kid'),
  ];
  for (const kp of possibleKidPaths) {
    if (fs.existsSync(kp)) {
      app.use('/kid', express.static(kp, {
        maxAge: '1y',
        immutable: true,
      }));
      break;
    }
  }

  // Global prefix for API versioning
  app.setGlobalPrefix('api/v1');

  // Register Global Exception Filter for standardized Vietnamese errors
  app.useGlobalFilters(new GlobalExceptionFilter());

  // Root Health Check & Service info endpoint
  const expressApp = app.getHttpAdapter().getInstance();
  expressApp.get('/', (_req: any, res: any) => {
    res.status(200).json({
      name: 'VocabFlow Student API',
      service: 'vocabflow-app-api',
      status: 'UP',
      health: '/health',
      docs: '/api/docs',
      timestamp: new Date().toISOString(),
    });
  });
  expressApp.get('/health', (_req: any, res: any) => {
    res.status(200).json({ status: 'UP', service: 'vocabflow-app-api', timestamp: new Date().toISOString() });
  });

  // Enable CORS for Student Domain (Web, Localhost, Mobile Capacitor apps)
  const allowedOrigins = [
    clientUrl,
    'https://app.vocalflow.site',
    'https://vocalflow.site',
    'http://localhost:3000',
    'http://localhost:4000',
    'http://localhost:5173',
    'https://localhost',
    'http://localhost',
    'capacitor://localhost',
  ].filter(Boolean) as string[];
  app.enableCors({
    origin: (origin, callback) => {
      // CORS credentialed requests are allowed only from explicitly configured origins.
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(null, false);
      }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  // Global Validation Pipe
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  // OpenAPI Swagger Documentation
  const config = new DocumentBuilder()
    .setTitle('VocabFlow AI API')
    .setDescription('Production-ready API for VocabFlow AI: Spaced Repetition, Adaptive Learning, Vocabulary Explorer & AI Tutor')
    .setVersion('1.0.0')
    .addBearerAuth()
    .addTag('Authentication')
    .addTag('Placement Test & Onboarding')
    .addTag('Dashboard & Analytics')
    .addTag('Vocabulary')
    .addTag('Smart Review Engine')
    .addTag('AI Vocabulary Assistant')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(port, '0.0.0.0');
  logger.log(`🚀 VocabFlow API running on: http://localhost:${port}/api/v1`);
  logger.log(`📚 Swagger Documentation: http://localhost:${port}/api/docs`);
}

bootstrap();
