/**
 * Utility to process, downscale, and convert an uploaded meal image to base64
 * for direct Gemini Multimodal API consumption.
 */
export async function processMealImage(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    let completed = false;
    const timeout = setTimeout(() => {
      if (!completed) {
        completed = true;
        reject(new Error('Tempo limite excedido ao processar a fotografia. Tente novamente ou use outra imagem.'));
      }
    }, 15000);

    const safeResolve = (data: { base64: string; mimeType: string }) => {
      if (!completed) {
        completed = true;
        clearTimeout(timeout);
        resolve(data);
      }
    };

    const safeReject = (err: Error) => {
      if (!completed) {
        completed = true;
        clearTimeout(timeout);
        reject(err);
      }
    };

    const reader = new FileReader();

    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        try {
          // Limit max dimension to 1200px to maintain fast network transmission to Gemini
          const maxDim = 1200;
          let width = img.width;
          let height = img.height;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            safeReject(new Error('Falha ao aceder ao contexto do canvas para processar a imagem.'));
            return;
          }

          ctx.drawImage(img, 0, 0, width, height);

          // Export as JPEG with 0.85 quality
          const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
          const base64 = dataUrl.split(',')[1];

          if (!base64) {
            safeReject(new Error('Falha ao converter a fotografia para dados base64.'));
            return;
          }

          safeResolve({
            base64,
            mimeType: 'image/jpeg',
          });
        } catch (err) {
          safeReject(err instanceof Error ? err : new Error('Erro ao processar imagem.'));
        }
      };

      img.onerror = () => safeReject(new Error('Falha ao descodificar a imagem. O ficheiro pode estar corrompido ou num formato não suportado.'));
      img.src = e.target?.result as string;
    };

    reader.onerror = () => safeReject(new Error('Falha ao ler o ficheiro de imagem.'));
    reader.readAsDataURL(file);
  });
}
