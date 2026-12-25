export function compressPhoto(source) {
  const width = source.videoWidth || source.naturalWidth;
  const height = source.videoHeight || source.naturalHeight;
  if (!width || !height) throw new Error('Missing image');
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  for (const edge of [1200, 960, 720, 480]) {
    const scale = Math.min(1, edge / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(source, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.84, 0.68]) {
      const url = canvas.toDataURL('image/jpeg', quality);
      if (!url.startsWith('data:image/jpeg;base64,')) throw new Error('JPEG unavailable');
      const photo = url.split(',')[1];
      if (photo.length <= 409600) {
        const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) => n.toString(16).padStart(2, '0')).join('');
        return { id, photo };
      }
    }
  }
  throw new Error('Image too large');
}

export async function readPhoto(file) {
  if (!file.type.startsWith('image/') || file.size > 20 * 1024 * 1024) throw new Error('Invalid file');
  const image = new Image();
  image.src = URL.createObjectURL(file);
  try {
    await image.decode();
    return compressPhoto(image);
  } finally {
    URL.revokeObjectURL(image.src);
  }
}
