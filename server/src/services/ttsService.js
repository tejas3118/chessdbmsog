import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const TTS_CACHE_DIR = path.resolve(process.cwd(), 'storage', 'tts');
let ttsPromise = null;

async function getKokoro() {
  if (!ttsPromise) {
    ttsPromise = (async () => {
      const { KokoroTTS } = await import('kokoro-js');
      return KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', {
        dtype: 'q8',
      });
    })();
  }
  return ttsPromise;
}

export async function synthesizeSpeech({ text, voiceId = 'af_heart' }) {
  const cleanText = String(text || '').trim();
  if (!cleanText) throw new Error('Text is required.');
  fs.mkdirSync(TTS_CACHE_DIR, { recursive: true });

  const hash = crypto
    .createHash('sha256')
    .update(`${voiceId}:${cleanText}`)
    .digest('hex')
    .slice(0, 24);
  const filePath = path.join(TTS_CACHE_DIR, `${hash}.wav`);

  if (fs.existsSync(filePath)) {
    return fs.readFileSync(filePath);
  }

  const tts = await getKokoro();
  const audio = await tts.generate(cleanText, { voice: voiceId });
  await audio.save(filePath);
  return fs.readFileSync(filePath);
}
