// Vector codec and similarity. Nothing here touches the network.
//
// Storage format: little-endian IEEE-754 binary32 lanes, base64 encoded. That
// is byte-exact for float32 (no decimal rounding), stays valid UTF-8 text, and
// costs about 1.37 characters per stored dimension.

/** Encode a numeric array as base64 little-endian float32. */
export function encodeVector(values) {
  const floats = Float32Array.from(values);
  const bytes = Buffer.alloc(floats.length * 4);
  for (let index = 0; index < floats.length; index += 1) bytes.writeFloatLE(floats[index], index * 4);
  return bytes.toString('base64');
}

/** Decode base64 little-endian float32 back to a Float32Array. */
export function decodeVector(encoded, expectedDimensions = null) {
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length % 4 !== 0) throw new Error('encoded vector length is not a multiple of 4 bytes');
  const floats = new Float32Array(bytes.length / 4);
  for (let index = 0; index < floats.length; index += 1) floats[index] = bytes.readFloatLE(index * 4);
  if (expectedDimensions !== null && floats.length !== expectedDimensions) {
    throw new Error(`expected ${expectedDimensions} dimensions, decoded ${floats.length}`);
  }
  return floats;
}

/** L2 norm. */
export function norm(values) {
  let total = 0;
  for (let index = 0; index < values.length; index += 1) total += values[index] * values[index];
  return Math.sqrt(total);
}

/** Unit-normalize; a zero vector is rejected rather than silently passed through. */
export function normalize(values) {
  const length = norm(values);
  if (!(length > 0) || !Number.isFinite(length)) throw new Error('cannot normalize a zero or non-finite vector');
  return Float32Array.from(values, (value) => value / length);
}

/**
 * Matryoshka truncation: keep the leading `dimensions` lanes, then renormalize.
 * Qwen3 embedding models are trained so leading prefixes remain usable; this
 * repository verifies that claim on this corpus instead of assuming it.
 */
export function truncate(values, dimensions) {
  if (!Number.isInteger(dimensions) || dimensions <= 0 || dimensions > values.length) {
    throw new Error(`invalid truncation width: ${dimensions}`);
  }
  return normalize(values.slice(0, dimensions));
}

/**
 * Cosine similarity. Accumulation order is the lane order, so the result is
 * bit-identical on every run and every platform with IEEE-754 doubles.
 */
export function cosine(a, b) {
  if (a.length !== b.length) throw new Error(`dimension mismatch: ${a.length} vs ${b.length}`);
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let index = 0; index < a.length; index += 1) {
    dot += a[index] * b[index];
    normA += a[index] * a[index];
    normB += b[index] * b[index];
  }
  if (!(normA > 0) || !(normB > 0)) throw new Error('cosine is undefined for a zero vector');
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}
