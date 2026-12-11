import { extractImages, extractLinks, extractText, getDocumentProxy } from 'unpdf';
import { HttpError } from '../../middleware/errorHandler.js';
import type { OcrProvider } from './ocrParser.service.js';

export interface PdfExtractionResult {
  text: string;
  totalPages: number;
  links: string[];
  usedOcrFallback: boolean;
}

export async function extractPdfContent(
  buffer: Buffer,
  ocrProvider?: OcrProvider,
): Promise<PdfExtractionResult> {
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>>;
  try {
    pdf = await getDocumentProxy(new Uint8Array(buffer));
  } catch {
    throw new HttpError(
      400,
      'UNREADABLE_PDF',
      'Unable to parse the uploaded PDF document. The file may be corrupted or password-protected.',
    );
  }

  try {
    const [textResult, linksResult] = await Promise.all([
      extractText(pdf, { mergePages: true }),
      extractLinks(pdf).catch(() => ({ totalPages: 0, links: [] as string[][] })),
    ]);

    const rawText = (typeof textResult.text === 'string' ? textResult.text : '').trim();
    const flattenedLinks = Array.from(new Set(linksResult.links.flat())).slice(0, 20);

    // If born-digital text exists, return it directly with discovered annotation links
    if (rawText.replace(/\s+/g, '').length >= 30) {
      const combined =
        flattenedLinks.length > 0
          ? `${rawText}\n\nDiscovered PDF links:\n${flattenedLinks.join('\n')}`
          : rawText;
      return {
        text: combined,
        totalPages: textResult.totalPages,
        links: flattenedLinks,
        usedOcrFallback: false,
      };
    }

    // Scanned PDF fallback: extract embedded page images (up to first 3 pages) and run OCR
    if (ocrProvider) {
      const maxOcrPages = Math.min(textResult.totalPages || 1, 3);
      const ocrChunks: string[] = [];

      for (let pageNum = 1; pageNum <= maxOcrPages; pageNum += 1) {
        try {
          const images = await extractImages(pdf, pageNum, { format: 'png' });
          for (const img of images.slice(0, 2)) {
            const ocr = await ocrProvider.recognize(Buffer.from(img.data));
            if (ocr.text.trim().length > 0) {
              ocrChunks.push(ocr.text.trim());
            }
          }
        } catch {
          // Continue scanning remaining pages if one embedded image fails to decode
        }
      }

      const ocrCombined = ocrChunks.join('\n\n').trim();
      if (ocrCombined.replace(/\s+/g, '').length >= 20) {
        return {
          text:
            flattenedLinks.length > 0
              ? `${ocrCombined}\n\nDiscovered PDF links:\n${flattenedLinks.join('\n')}`
              : ocrCombined,
          totalPages: textResult.totalPages,
          links: flattenedLinks,
          usedOcrFallback: true,
        };
      }
    }

    throw new HttpError(
      422,
      'PDF_NO_READABLE_TEXT',
      'No readable text could be extracted from this PDF (it may be an unreadable scan or empty document).',
    );
  } catch (error) {
    if (error instanceof HttpError) {
      throw error;
    }
    throw new HttpError(
      400,
      'UNREADABLE_PDF',
      'Unable to extract text from the uploaded PDF document.',
    );
  } finally {
    if ('cleanup' in pdf && typeof pdf.cleanup === 'function') {
      await pdf.cleanup().catch(() => undefined);
    }
  }
}
