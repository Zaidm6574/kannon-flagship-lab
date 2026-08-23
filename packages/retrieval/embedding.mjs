// Local embedding client. Loopback only.
//
// Importing this module performs no I/O. Nothing in the verify path calls it;
// only `scripts/build-retrieval-fixture.mjs --execute` does. The host allowlist
// below is a hard gate, so a mistyped endpoint fails closed instead of sending
// synthetic text to a remote service.

export const DEFAULT_ENDPOINT = 'http://127.0.0.1:11434/api/embed';
export const DEFAULT_MODEL_TAG = 'qwen3-embedding:8b';
export const TAGS_ENDPOINT = 'http://127.0.0.1:11434/api/tags';

const LOOPBACK_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]', '::1']);

export function assertLoopback(endpoint) {
  const url = new URL(endpoint);
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error(`unsupported protocol: ${url.protocol}`);
  if (!LOOPBACK_HOSTS.has(url.hostname)) throw new Error(`refusing a non-loopback embedding endpoint: ${url.hostname}`);
  return url;
}

async function postJson(endpoint, payload, timeoutMs) {
  assertLoopback(endpoint);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    if (!response.ok) throw new Error(`embedding endpoint returned ${response.status}`);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}

/** Read the local model record so the fixture can record what actually ran. */
export async function describeModel({ tagsEndpoint = TAGS_ENDPOINT, model = DEFAULT_MODEL_TAG, timeoutMs = 15000 } = {}) {
  assertLoopback(tagsEndpoint);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let payload;
  try {
    const response = await fetch(tagsEndpoint, { signal: controller.signal });
    if (!response.ok) throw new Error(`model listing returned ${response.status}`);
    payload = await response.json();
  } finally {
    clearTimeout(timer);
  }
  const entry = (payload.models ?? []).find((candidate) => candidate.name === model);
  if (!entry) throw new Error(`local model not installed: ${model}`);
  return {
    reference: entry.name,
    local_model_id: String(entry.digest ?? '').slice(0, 12),
    local_digest_sha256: entry.digest ?? null,
    architecture: entry.details?.family ?? null,
    parameter_size: entry.details?.parameter_size ?? null,
    quantization: entry.details?.quantization_level ?? null,
    reported_embedding_length: entry.details?.embedding_length ?? null,
  };
}

/**
 * Embed inputs one at a time, in order. Batching is avoided deliberately: a
 * single-input request makes the recorded vector independent of batch grouping.
 */
export async function embedEach(inputs, {
  endpoint = DEFAULT_ENDPOINT,
  model = DEFAULT_MODEL_TAG,
  timeoutMs = 120000,
  onProgress = null,
} = {}) {
  const vectors = [];
  for (let index = 0; index < inputs.length; index += 1) {
    const payload = await postJson(endpoint, { model, input: inputs[index] }, timeoutMs);
    const embedding = payload.embeddings?.[0];
    if (!Array.isArray(embedding) || embedding.length === 0) throw new Error(`empty embedding for input ${index}`);
    if (embedding.some((value) => !Number.isFinite(value))) throw new Error(`non-finite embedding for input ${index}`);
    vectors.push(embedding);
    if (onProgress) onProgress(index + 1, inputs.length);
  }
  return vectors;
}
