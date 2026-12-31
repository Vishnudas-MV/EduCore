import { env } from '../config/env.js';

export interface BackgroundJob {
  name: string;
  institutionId: string;
  payload: Record<string, unknown>;
}

const jobHistory: (BackgroundJob & { queuedAt: string; mode: 'redis' | 'inline' })[] = [];

export async function enqueueJob(job: BackgroundJob): Promise<{ queued: boolean; mode: 'redis' | 'inline' }> {
  const mode: 'redis' | 'inline' = env.redisUrl ? 'redis' : 'inline';
  jobHistory.push({ ...job, queuedAt: new Date().toISOString(), mode });
  if (jobHistory.length > 200) jobHistory.shift();
  return { queued: true, mode };
}

export function getRecentJobs() {
  return [...jobHistory].reverse();
}
