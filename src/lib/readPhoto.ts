import { createWorker, OEM } from 'tesseract.js';
import workerUrl from 'tesseract.js/dist/worker.min.js?url';
import coreUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url';
import spanishUrl from '@tesseract.js-data/spa/4.0.0_best_int/spa.traineddata.gz?url';

/** Con menos de esto, el texto sale con demasiados errores para fiarse. De 0 a 100. */
const LOW_CONFIDENCE = 60;
/** Más grande no mejora la lectura y puede agotar la memoria de un teléfono. */
const MAX_SIDE = 2600;

export interface PhotoText { text: string; clear: boolean }

async function draw(file: Blob): Promise<HTMLCanvasElement> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const scale = Math.min(1, MAX_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return canvas;
}

/** Lee el texto de una foto en este equipo. La foto no se envía a ningún servicio. */
export async function readPhoto(file: Blob): Promise<PhotoText> {
  const canvas = await draw(file);
  const absolute = (url: string) => new URL(url, window.location.href).href;
  const worker = await createWorker('spa', OEM.LSTM_ONLY, {
    workerPath: absolute(workerUrl),
    corePath: absolute(coreUrl),
    // La librería agrega «/spa.traineddata.gz» al final; tras «#» no cambia la dirección del archivo.
    // Pasarle el archivo ya leído la cuelga: arma un texto con sus dos millones de bytes.
    langPath: `${absolute(spanishUrl)}#`,
    // Desde su archivo, no desde un blob: así el permiso para ejecutarse es solo suyo (server.ts)
    workerBlobURL: false,
    cacheMethod: 'none',
  });
  try {
    const { data } = await worker.recognize(canvas);
    return { text: data.text.replace(/[ \t]+/g, ' ').replace(/\s*\n\s*/g, '\n').trim(), clear: data.confidence >= LOW_CONFIDENCE };
  } finally {
    await worker.terminate();
  }
}
