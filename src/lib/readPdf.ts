import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist/legacy/build/pdf.mjs';
import worker from 'pdfjs-dist/legacy/build/pdf.worker.min.mjs?url';
import type { Piece } from './bulletin';

GlobalWorkerOptions.workerSrc = worker;

/** Lee el texto de un PDF en este equipo, con el lugar de cada trozo. El archivo no se envía a ninguna parte. */
export async function readPdf(file: Blob): Promise<Piece[][]> {
  const task = getDocument({ data: new Uint8Array(await file.arrayBuffer()), verbosity: 0 });
  const pdf = await task.promise;
  try {
    const pages: Piece[][] = [];
    for (let n = 1; n <= pdf.numPages; n += 1) {
      const page = await pdf.getPage(n);
      const top = page.view[3];
      const { items } = await page.getTextContent();
      pages.push(items.flatMap((i) => ('str' in i ? [{ x: i.transform[4], y: top - i.transform[5], width: i.width, text: i.str }] : [])));
    }
    return pages;
  } finally {
    await task.destroy();
  }
}
