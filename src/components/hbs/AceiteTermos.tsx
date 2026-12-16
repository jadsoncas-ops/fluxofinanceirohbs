import { Link } from 'react-router-dom';

/** Caixa "Li e aceito" dos Termos e da Política de privacidade, usada no cadastro e no convite. */
export function AceiteTermos({ aceito, onChange }: { aceito: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start gap-2.5 text-[14px] text-muted-foreground cursor-pointer">
      <input type="checkbox" checked={aceito} onChange={e => onChange(e.target.checked)} required className="mt-1 w-4 h-4 accent-[hsl(var(--primary))]" />
      <span>
        Li e aceito os <Link to="/termos" target="_blank" className="font-semibold text-action">Termos de uso</Link> e a{' '}
        <Link to="/privacidade" target="_blank" className="font-semibold text-action">Política de privacidade</Link>.
      </span>
    </label>
  );
}
