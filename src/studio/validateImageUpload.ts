export const MAX_IMAGE_UPLOAD_BYTES = 50 * 1024 * 1024;
export const MAX_IMAGE_PIXELS = 40_000_000;

async function getImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  const data = new DataView(await file.arrayBuffer());
  const byte = (offset: number) => data.getUint8(offset);
  const ascii = (start: number, length: number) =>
    String.fromCharCode(...new Uint8Array(data.buffer, start, length));

  if (data.byteLength >= 24 && byte(0) === 0x89 && ascii(1, 3) === "PNG") {
    return { width: data.getUint32(16), height: data.getUint32(20) };
  }
  if (data.byteLength >= 26 && ascii(0, 2) === "BM") {
    return {
      width: Math.abs(data.getInt32(18, true)),
      height: Math.abs(data.getInt32(22, true)),
    };
  }
  if (data.byteLength >= 10 && ["GIF87a", "GIF89a"].includes(ascii(0, 6))) {
    return { width: data.getUint16(6, true), height: data.getUint16(8, true) };
  }
  if (data.byteLength >= 30 && ascii(0, 4) === "RIFF" && ascii(8, 4) === "WEBP") {
    const chunk = ascii(12, 4);
    if (chunk === "VP8X" && data.byteLength >= 30) {
      return {
        width: 1 + byte(24) + (byte(25) << 8) + (byte(26) << 16),
        height: 1 + byte(27) + (byte(28) << 8) + (byte(29) << 16),
      };
    }
    if (chunk === "VP8 " && data.byteLength >= 30) {
      return { width: data.getUint16(26, true) & 0x3fff, height: data.getUint16(28, true) & 0x3fff };
    }
    if (chunk === "VP8L" && data.byteLength >= 25) {
      const bits = data.getUint32(21, true);
      return { width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1 };
    }
  }
  if (data.byteLength >= 4 && byte(0) === 0xff && byte(1) === 0xd8) {
    let offset = 2;
    while (offset + 9 < data.byteLength) {
      if (byte(offset) !== 0xff) {
        offset += 1;
        continue;
      }
      const marker = byte(offset + 1);
      const segmentLength = data.getUint16(offset + 2);
      if (segmentLength < 2 || offset + 2 + segmentLength > data.byteLength) break;
      const isStartOfFrame =
        marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isStartOfFrame) {
        return {
          width: data.getUint16(offset + 7),
          height: data.getUint16(offset + 5),
        };
      }
      offset += 2 + segmentLength;
    }
  }
  return null;
}

export async function validateImageUpload(file: File): Promise<string | null> {
  if (!file.type.startsWith("image/")) return "Choose a supported image file.";
  if (file.type === "image/svg+xml") return "SVG uploads are not supported.";
  if (file.size > MAX_IMAGE_UPLOAD_BYTES) return "Images must be 50 MB or smaller.";

  try {
    const dimensions = await getImageDimensions(file);
    if (!dimensions) return "This image format is not supported. Use PNG, JPEG, GIF, BMP, or WebP.";
    const { width, height } = dimensions;
    if (width <= 0 || height <= 0) return "The image has invalid dimensions.";
    if (width * height > MAX_IMAGE_PIXELS) return "This image is too large to process safely (maximum 40 megapixels).";
  } catch {
    return "This image could not be decoded.";
  }
  return null;
}
