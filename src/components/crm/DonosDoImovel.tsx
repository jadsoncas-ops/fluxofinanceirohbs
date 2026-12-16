import type { Client } from '@/lib/types';
import type { DonoDraft } from '@/lib/clientes/proprietarios';
import { enderecoEmTexto } from '@/lib/producao/proprietarios';
import { BlocoPainel } from '@/components/hbs/SideDrawer';
import { ProprietariosEditor } from './ProprietariosEditor';

/** "Quem são os donos deste imóvel?": todos do cadastro já marcados. Desmarcar vale só para este trabalho. */
export function DonosDoImovel({ principal, enderecoPrincipal, donos, onDonos, fora, onFora, onPendente }: {
  principal: { nome: string; documento?: string | null };
  enderecoPrincipal?: Client['endereco'];
  donos: DonoDraft[];
  onDonos: (l: DonoDraft[]) => void;
  /** Chaves desmarcadas ('cliente' = o próprio cliente). */
  fora: string[];
  onFora: (l: string[]) => void;
  onPendente: (p: boolean) => void;
}) {
  const todos = [{ key: 'cliente', nome: principal.nome }, ...donos.map(d => ({ key: d.key, nome: d.dados.nome }))];
  return (
    <BlocoPainel titulo="Quem são os donos deste imóvel?" descricao="Entram sozinhos nos documentos. Desmarcar vale só para este trabalho.">
      <div className="flex flex-col">
        {todos.map(t => (
          <label key={t.key} className="flex items-center gap-2.5 min-h-11 text-[15px] cursor-pointer">
            <input type="checkbox" checked={!fora.includes(t.key)} onChange={e => onFora(e.target.checked ? fora.filter(k => k !== t.key) : [...fora, t.key])} className="w-5 h-5 accent-action flex-none" />
            <span className="min-w-0 break-words">{t.nome}{t.key === 'cliente' && <span className="text-muted-foreground"> (cliente)</span>}</span>
          </label>
        ))}
        {todos.every(t => fora.includes(t.key)) && <p className="text-[14px] text-tone-red-fg">Marque pelo menos um dono.</p>}
      </div>
      {/* Só o "+ Proprietário": quem já está na lista aparece acima, com a caixa de marcar. */}
      <ProprietariosEditor somenteAdicionar lista={donos} principal={{ nome: principal.nome, cpf: principal.documento }} enderecoPrincipal={enderecoEmTexto(enderecoPrincipal)}
        onSalvar={d => onDonos([...donos, d])} onRemover={k => onDonos(donos.filter(d => d.key !== k))} onPendente={onPendente} />
    </BlocoPainel>
  );
}
