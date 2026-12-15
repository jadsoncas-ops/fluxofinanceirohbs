import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy } from 'lucide-react';
import { toast } from 'sonner';

/** QR Code do Pix copia e cola, com botão de copiar o código. */
export function PixQrCode({ codigo, valor }: { codigo: string; valor: string }) {
  const [imagem, setImagem] = useState('');

  useEffect(() => {
    let vivo = true;
    QRCode.toDataURL(codigo, { margin: 1, width: 220, errorCorrectionLevel: 'M' }).then(url => { if (vivo) setImagem(url); }).catch(() => setImagem(''));
    return () => { vivo = false; };
  }, [codigo]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(codigo);
      toast.success('Código Pix copiado.');
    } catch {
      toast.error('Não foi possível copiar. Selecione o código e copie.');
    }
  }

  return (
    <div className="flex items-center gap-4 p-3 rounded-[12px] border border-border">
      {imagem ? <img src={imagem} alt="QR Code do Pix" className="w-[110px] h-[110px] flex-none" /> : <div className="w-[110px] h-[110px] flex-none bg-muted rounded" />}
      <div className="flex flex-col gap-1.5 min-w-0">
        <span className="text-[14px] font-semibold">Pix de {valor}</span>
        <span className="text-[12.5px] text-muted-foreground">O código já vai na mensagem. O QR serve para o cliente pagar na hora, pela tela.</span>
        <button type="button" onClick={copiar} className="self-start min-h-8 px-3 rounded-lg border border-border text-[13px] font-medium inline-flex items-center gap-1.5"><Copy className="w-3.5 h-3.5" /> Copiar código Pix</button>
      </div>
    </div>
  );
}
