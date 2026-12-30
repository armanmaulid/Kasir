// Foto dari HP bisa beberapa MB. Dikecilkan di browser dulu, baru dikirim.
const MAX_SIDE = 480;
const MAX_BYTES = 150 * 1024;
const BAD = 'Foto tidak bisa dibaca. Pakai foto JPG atau PNG.';

async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } catch {
      throw new Error(BAD);
    } finally {
      URL.revokeObjectURL(url);
    }
  }
}

const toBlob = (canvas, type, quality) => new Promise((done) => canvas.toBlob(done, type, quality));

export async function compressImage(file) {
  const src = await decode(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(src.width, src.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(src.width * scale));
  canvas.height = Math.max(1, Math.round(src.height * scale));
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff'; // latar PNG transparan
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
  for (const quality of [0.8, 0.65, 0.5]) {
    let blob = await toBlob(canvas, 'image/webp', quality);
    // Browser yang tidak bisa membuat WebP mengembalikan PNG; pakai JPEG.
    if (blob && blob.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg', quality);
    if (blob && blob.size <= MAX_BYTES) return blob;
  }
  throw new Error(BAD);
}

export const fileSize = (n) => (n >= 1048576 ? (n / 1048576).toLocaleString('id-ID', { maximumFractionDigits: 1 }) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');
