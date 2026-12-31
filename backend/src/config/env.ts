import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
    PORT: z.coerce.number().int().min(1).max(65535).default(4000),
    MONGODB_URI: z.string().min(1).default('mongodb://127.0.0.1:27017/educore'),
    JWT_SECRET: z.string().min(1).default('educore_dev_jwt_secret_change_in_prod'),
    JWT_EXPIRES_IN: z.string().min(1).default('7d'),
    CORS_ORIGIN: z.string().min(1).default('http://localhost:5174'),
    GEMINI_API_KEY: z.string().optional().default(''),
    GEMINI_MODEL: z.string().min(1).default('gemini-2.5-flash'),
    SCHOOL_NAME: z.string().min(1).default('EduCore'),
    TRUST_PROXY: z.coerce.number().int().min(0).max(10).default(1),
    COOKIE_MAX_AGE_MS: z.coerce.number().int().positive().default(7 * 24 * 60 * 60 * 1000),
    AI_SERVICE_URL: z.string().optional().default(''),
    AI_SERVICE_SECRET: z.string().optional().default(''),
    REDIS_URL: z.string().optional().default(''),
    POSTGRES_URL: z.string().optional().default(''),
    VIDEOSDK_API_KEY: z.string().optional().default(''),
    VIDEOSDK_SECRET: z.string().optional().default(''),
  })
  .superRefine((data, ctx) => {
    const isProductionLike = data.NODE_ENV === 'production' || data.NODE_ENV === 'staging';
    if (isProductionLike) {
      if (!process.env.JWT_SECRET || data.JWT_SECRET.length < 32) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['JWT_SECRET'],
          message: 'JWT_SECRET must be explicitly set and at least 32 characters in production/staging',
        });
      }
      if (!process.env.MONGODB_URI) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['MONGODB_URI'],
          message: 'MONGODB_URI must be explicitly set in production/staging',
        });
      }
    }
  });

const parsed = envSchema.safeParse(process.env);
if (!parsed.success) {
  const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
  throw new Error(`Invalid environment configuration: ${details}`);
}

const raw = parsed.data;
const isProd = raw.NODE_ENV === 'production' || raw.NODE_ENV === 'staging';

export const env = {
  nodeEnv: raw.NODE_ENV,
  isProd,
  port: raw.PORT,
  mongodbUri: raw.MONGODB_URI,
  jwtSecret: raw.JWT_SECRET,
  jwtExpiresIn: raw.JWT_EXPIRES_IN,
  corsOrigin: raw.CORS_ORIGIN,
  corsOrigins: raw.CORS_ORIGIN.split(',')
    .map((s) => s.trim())
    .filter(Boolean),
  geminiApiKey: raw.GEMINI_API_KEY,
  geminiModel: raw.GEMINI_MODEL,
  schoolName: raw.SCHOOL_NAME,
  trustProxy: raw.TRUST_PROXY,
  cookieMaxAgeMs: raw.COOKIE_MAX_AGE_MS,
  aiServiceUrl: raw.AI_SERVICE_URL,
  aiServiceSecret: raw.AI_SERVICE_SECRET,
  redisUrl: raw.REDIS_URL,
  postgresUrl: raw.POSTGRES_URL,
  videosdkApiKey: raw.VIDEOSDK_API_KEY,
  videosdkSecret: raw.VIDEOSDK_SECRET,
};
