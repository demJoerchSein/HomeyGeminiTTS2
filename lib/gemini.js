'use strict';

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta/models';
const REQUEST_TIMEOUT_MS = 150000;
const DEFAULT_MODEL = 'gemini-3.8-flash-lite-tts';

function pcmToWav(pcm, sampleRate = 24000, channels = 1, bitsPerSample = 16) {
  const byteRate = (sampleRate * channels * bitsPerSample) / 8;
  const blockAlign = (channels * bitsPerSample) / 8;
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write('WAVE', 8);
  header.write('fmt ', 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitsPerSample, 34);
  header.write('data', 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]);
}

/**
 * Synthesizes speech with Gemini TTS and returns a WAV buffer.
 */
async function synthesizeOnce({ apiKey, text, voice = 'Kore', model = DEFAULT_MODEL, style, temperature }) {
  if (!apiKey) throw new Error('Gemini API key is not configured in the app settings');
  if (!text || !String(text).trim()) throw new Error('No text to speak');

  const prompt = style && String(style).trim() ? `${String(style).trim()}: ${text}` : String(text);
  const generationConfig = {
    responseModalities: ['AUDIO'],
    speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: voice } } },
  };
  if (typeof temperature === 'number') generationConfig.temperature = temperature;

  const res = await fetch(`${API_BASE}/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
    body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  }).catch((err) => {
    if (err && (err.name === 'TimeoutError' || err.name === 'AbortError')) {
      throw new Error(`Gemini TTS timeout after ${REQUEST_TIMEOUT_MS} ms (model ${model}). Use a faster model or a shorter text.`);
    }
    throw err;
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = body && body.error && body.error.message ? body.error.message : `HTTP ${res.status}`;
    throw new Error(`Gemini TTS error: ${message}`);
  }

  const parts = (((body.candidates || [])[0] || {}).content || {}).parts || [];
  const audioPart = parts.find((p) => p.inlineData && p.inlineData.data);
  if (!audioPart) {
    const candidate = (body.candidates || [])[0] || {};
    const textPart = parts.find((p) => p.text);
    const reason = candidate.finishReason || (body.promptFeedback && body.promptFeedback.blockReason) || 'unknown';
    const err = new Error(`Gemini TTS returned no audio (reason: ${reason}${textPart ? `, text: ${String(textPart.text).slice(0, 120)}` : ''})`);
    err.retryable = true;
    throw err;
  }

  const mime = audioPart.inlineData.mimeType || '';
  const rateMatch = /rate=(\d+)/.exec(mime);
  const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
  return pcmToWav(Buffer.from(audioPart.inlineData.data, 'base64'), sampleRate);
}

/**
 * Gemini TTS occasionally answers without audio (finishReason OTHER) - retry a few times.
 */
async function synthesize(options, attempts = 3) {
  let lastError;
  for (let i = 1; i <= attempts; i++) {
    try {
      return await synthesizeOnce(options);
    } catch (err) {
      lastError = err;
      if (!err.retryable || i === attempts) break;
      await new Promise((resolve) => setTimeout(resolve, 500 * i));
    }
  }
  throw lastError;
}

module.exports = { synthesize, pcmToWav };
