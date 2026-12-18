import os from 'node:os';
import { createWorker } from 'tesseract.js';

export interface OcrResult {
  text: string;
  confidence: number | null;
}

export interface OcrProvider {
  recognize(imageBuffer: Buffer): Promise<OcrResult>;
}

export function createTesseractOcrProvider(): OcrProvider {
  return {
    async recognize(imageBuffer: Buffer): Promise<OcrResult> {
      const worker = await createWorker('eng', undefined, {
        cachePath: os.tmpdir(),
        logger: () => undefined,
        errorHandler: () => undefined,
      });
      try {
        const result = await worker.recognize(imageBuffer);
        const text = (result.data.text || '').trim();
        const confidence =
          typeof result.data.confidence === 'number'
            ? Number((result.data.confidence / 100).toFixed(2))
            : null;
        return { text, confidence };
      } finally {
        await worker.terminate();
      }
    },
  };
}
