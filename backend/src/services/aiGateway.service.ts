import { env } from '../config/env.js';

export async function callAiService<T>(path: string, body: unknown): Promise<T | null> {
  if (!env.aiServiceUrl) return null;
  try {
    const res = await fetch(`${env.aiServiceUrl.replace(/\/$/, '')}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(env.aiServiceSecret ? { 'X-Service-Secret': env.aiServiceSecret } : {}),
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}
