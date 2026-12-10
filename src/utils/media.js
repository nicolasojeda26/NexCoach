// Achica una foto en el navegador antes de guardarla/subirla (las fotos del celular pesan varios MB).
export async function compressImage(file, { maxSide = 1280, quality = 0.8, png = false } = {}) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error('No se pudo leer la imagen.'));
      i.src = url;
    });
    const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.width * scale);
    canvas.height = Math.round(img.height * scale);
    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
    // PNG conserva la transparencia (logos); JPG para fotos.
    const type = png ? 'image/png' : 'image/jpeg';
    const blob = await new Promise(r => canvas.toBlob(r, type, quality));
    const name = file.name.replace(/\.[^.]+$/, '') + (png ? '.png' : '.jpg');
    return new File([blob], name, { type });
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    r.readAsDataURL(file);
  });
}

export const MAX_VIDEO_MB = 50;

// Miniatura (JPG) de un video del celular, tomada del primer segundo. null si el navegador no puede.
export function videoThumbnail(file, { atSecond = 1, maxSide = 640 } = {}) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    let done = false;
    const finish = (result) => { if (done) return; done = true; URL.revokeObjectURL(url); resolve(result); };
    const timer = setTimeout(() => finish(null), 8000);
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;
    video.src = url;
    video.onloadedmetadata = () => {
      video.currentTime = Math.min(atSecond, Math.max(0, (video.duration || 1) / 2));
    };
    video.onseeked = () => {
      try {
        const scale = Math.min(1, maxSide / Math.max(video.videoWidth, video.videoHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(video.videoWidth * scale);
        canvas.height = Math.round(video.videoHeight * scale);
        canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
        canvas.toBlob((blob) => {
          clearTimeout(timer);
          finish(blob ? { file: new File([blob], 'miniatura.jpg', { type: 'image/jpeg' }), duration: video.duration } : null);
        }, 'image/jpeg', 0.75);
      } catch (e) { clearTimeout(timer); finish(null); }
    };
    video.onerror = () => { clearTimeout(timer); finish(null); };
  });
}
