import { spriteSheet, type MediaKind } from "../../domain/habitat/media";

export const mediaLimit = { sprite: 96 * 1024, cry: 2 * 1024 * 1024 };

function textAt(bytes: Uint8Array, start: number, end: number): string {
  return String.fromCharCode(...bytes.subarray(start, end));
}

/** Verifica los contenedores admitidos y el tamaño de la hoja de fotogramas. */
export function isAcceptedMedia(bytes: Uint8Array, kind: MediaKind): boolean {
  if (bytes.byteLength > mediaLimit[kind]) {
    return false;
  }
  if (kind === "cry") {
    return (
      bytes.byteLength >= 44 &&
      textAt(bytes, 0, 4) === "RIFF" &&
      textAt(bytes, 8, 12) === "WAVE"
    );
  }
  if (
    bytes.byteLength < 33 ||
    textAt(bytes, 0, 8) !== "\x89PNG\r\n\x1a\n" ||
    textAt(bytes, 12, 16) !== "IHDR"
  ) {
    return false;
  }
  const data = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return (
    data.getUint32(8) === 13 &&
    data.getUint32(16) === spriteSheet.frameWidth * spriteSheet.frameCount &&
    data.getUint32(20) === spriteSheet.frameHeight
  );
}
