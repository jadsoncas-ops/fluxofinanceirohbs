/** Comprime uma imagem no navegador (redimensiona + reexporta em JPEG) antes de salvar como data
 *  URI — mesmo padrão já usado na logo da empresa e nas fotos de avaliação deste projeto (sem
 *  storage externo). `maxDim` limita a maior dimensão; o resultado fica bem menor que a foto
 *  original de uma câmera/celular, o suficiente pra um avatar de perfil. */
export function comprimirFoto(file: File, maxDim = 480, qualidade = 0.82): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.onload = () => {
      img.onerror = () => reject(new Error('Não foi possível ler a imagem.'));
      img.onload = () => {
        const escala = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.round(img.width * escala);
        const h = Math.round(img.height * escala);
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('Canvas indisponível.')); return; }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', qualidade));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
