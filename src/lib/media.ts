// Mídia vai junto com a mensagem no Firestore (data URL), porque o Firebase Storage
// exige o plano pago. Um documento do Firestore tem limite de 1 MiB, então as
// fotos são reduzidas até caber e os áudios têm duração máxima.
export const MAX_MEDIA_CHARS = 950_000;
export const MAX_RECORDING_SECONDS = 60;

const IMAGE_STEPS: Array<{ side: number; quality: number }> = [
  { side: 1024, quality: 0.72 },
  { side: 800, quality: 0.6 },
  { side: 640, quality: 0.5 },
  { side: 480, quality: 0.45 },
];

export interface PreparedImage {
  dataUrl: string;
  width: number;
  height: number;
}

export function fitWithin(width: number, height: number, maxSide: number): { width: number; height: number } {
  const longest = Math.max(width, height);
  if (longest <= maxSide) return { width, height };
  const scale = maxSide / longest;
  return { width: Math.round(width * scale), height: Math.round(height * scale) };
}

function encodeJpeg(bitmap: ImageBitmap, side: number, quality: number): Promise<PreparedImage> {
  const { width, height } = fitWithin(bitmap.width, bitmap.height, side);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) return Promise.reject(new Error("canvas unavailable"));
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, width, height);
  context.drawImage(bitmap, 0, 0, width, height);
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => {
        if (!blob) return reject(new Error("encode failed"));
        blobToDataUrl(blob).then((dataUrl) => resolve({ dataUrl, width, height }), reject);
      },
      "image/jpeg",
      quality,
    ),
  );
}

export async function prepareImage(file: File): Promise<PreparedImage> {
  const bitmap = await createImageBitmap(file);
  try {
    let last: PreparedImage | null = null;
    for (const step of IMAGE_STEPS) {
      last = await encodeJpeg(bitmap, step.side, step.quality);
      if (last.dataUrl.length <= MAX_MEDIA_CHARS) return last;
    }
    throw new Error("image too large");
  } finally {
    bitmap.close();
  }
}

function canvasToDataUrl(canvas: HTMLCanvasElement, type: string, quality: number): string {
  return canvas.toDataURL(type, quality);
}

function drawCover(bitmap: ImageBitmap, width: number, height: number, background: string | null): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("canvas unavailable");
  if (background) {
    context.fillStyle = background;
    context.fillRect(0, 0, width, height);
  }
  const scale = Math.max(width / bitmap.width, height / bitmap.height);
  const drawWidth = bitmap.width * scale;
  const drawHeight = bitmap.height * scale;
  context.drawImage(bitmap, (width - drawWidth) / 2, (height - drawHeight) / 2, drawWidth, drawHeight);
  return canvas;
}

/** Foto de perfil: recorte quadrado no centro, JPEG pequeno (cabe com folga em 60 mil caracteres). */
export async function prepareProfilePhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    for (const [size, quality] of [[256, 0.8], [192, 0.7], [128, 0.65]] as const) {
      const dataUrl = canvasToDataUrl(drawCover(bitmap, size, size, "#ffffff"), "image/jpeg", quality);
      if (dataUrl.length <= 55_000) return dataUrl;
    }
    throw new Error("photo too large");
  } finally {
    bitmap.close();
  }
}

/** Plano de fundo das conversas: JPEG de até 320 mil caracteres, em proporção de celular. */
export async function prepareWallpaper(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    for (const [width, height, quality] of [[720, 1280, 0.6], [540, 960, 0.5], [405, 720, 0.45]] as const) {
      const dataUrl = canvasToDataUrl(drawCover(bitmap, width, height, "#000000"), "image/jpeg", quality);
      if (dataUrl.length <= 300_000) return dataUrl;
    }
    throw new Error("wallpaper too large");
  } finally {
    bitmap.close();
  }
}

/** Figurinha: recorte quadrado de 256 px; WebP quando o navegador codifica, senão JPEG. */
export async function prepareSticker(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  try {
    for (const [size, quality] of [[320, 0.8], [256, 0.7], [192, 0.6]] as const) {
      const canvas = drawCover(bitmap, size, size, "#ffffff");
      let dataUrl = canvasToDataUrl(canvas, "image/webp", quality);
      if (!dataUrl.startsWith("data:image/webp")) dataUrl = canvasToDataUrl(canvas, "image/jpeg", quality);
      if (dataUrl.length <= 150_000) return dataUrl;
    }
    throw new Error("sticker too large");
  } finally {
    bitmap.close();
  }
}

/** GIFs animados não podem ser recomprimidos no navegador, então só passam se já forem pequenos. */
export const MAX_GIF_BYTES = 680_000;

export async function readGif(file: File): Promise<string> {
  if (file.type !== "image/gif") throw new Error("not a gif");
  if (file.size > MAX_GIF_BYTES) throw new Error("gif too large");
  return blobToDataUrl(file);
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

const AUDIO_TYPES = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];

export function pickAudioMimeType(): string | undefined {
  if (typeof MediaRecorder === "undefined") return undefined;
  return AUDIO_TYPES.find((type) => MediaRecorder.isTypeSupported(type));
}

export interface Recording {
  stop: () => Promise<{ dataUrl: string; duration: number }>;
  cancel: () => void;
}

export async function startRecording(onAutoStop?: () => void): Promise<Recording> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const mimeType = pickAudioMimeType();
  const recorder = new MediaRecorder(stream, { ...(mimeType ? { mimeType } : {}), audioBitsPerSecond: 24_000 });
  const chunks: Blob[] = [];
  const startedAt = Date.now();
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };
  recorder.start();

  const release = () => stream.getTracks().forEach((track) => track.stop());
  const limit = window.setTimeout(() => {
    if (recorder.state !== "inactive") onAutoStop?.();
  }, MAX_RECORDING_SECONDS * 1000);

  const finish = () =>
    new Promise<Blob>((resolve) => {
      recorder.onstop = () => {
        window.clearTimeout(limit);
        release();
        resolve(new Blob(chunks, { type: recorder.mimeType || mimeType || "audio/webm" }));
      };
      if (recorder.state !== "inactive") recorder.stop();
      else recorder.onstop?.(new Event("stop"));
    });

  return {
    stop: async () => {
      const blob = await finish();
      const duration = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      const dataUrl = await blobToDataUrl(blob);
      if (dataUrl.length > MAX_MEDIA_CHARS) throw new Error("audio too large");
      return { dataUrl, duration };
    },
    cancel: () => {
      window.clearTimeout(limit);
      recorder.onstop = null;
      if (recorder.state !== "inactive") recorder.stop();
      release();
    },
  };
}
