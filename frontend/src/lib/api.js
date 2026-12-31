const USE_MOCK = import.meta.env.VITE_ENABLE_MOCK === 'true';
const BASE = import.meta.env.VITE_API_URL || '/api';

let mockModulePromise = null;
function loadMock() {
  if (!mockModulePromise) {
    mockModulePromise = import('../mock/sample.js');
  }
  return mockModulePromise;
}

async function request(method, path, body) {
  if (USE_MOCK) {
    const { sample } = await loadMock();
    return sample(method, path, body);
  }

  const res = await fetch(`${BASE}${path}`, {
    method,
    credentials: 'include',
    headers: body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (res.status === 204) return null;

  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const err = new Error(data?.message || `Request failed (${res.status})`);
    err.status = res.status;
    err.code = data?.code;
    throw err;
  }

  return data;
}

export const api = {
  get: (path) => request('GET', path),
  post: (path, body = {}) => request('POST', path, body),
  put: (path, body) => request('PUT', path, body),
  delete: (path) => request('DELETE', path),
};

export async function streamComment(studentId, tone, { onPiece, signal }) {
  if (USE_MOCK) {
    const { streamComment: mockStreamComment } = await loadMock();
    return mockStreamComment(studentId, tone, { onPiece, signal });
  }

  const res = await fetch(`${BASE}/reports/${studentId}/comment`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tone }),
    signal,
  });

  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const err = new Error(data?.message || 'Could not generate comment');
    err.status = res.status;
    throw err;
  }

  const reader = res.body?.getReader();
  if (!reader) return;

  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      onPiece(JSON.parse(trimmed));
    }
  }

  if (buffer.trim()) {
    onPiece(JSON.parse(buffer.trim()));
  }
}
