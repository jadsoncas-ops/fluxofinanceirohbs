import { supabase } from '@/integrations/supabase/client';

export type RespostaIa = { mensagem: string; pergunta?: string; acao?: string | null; dados?: Record<string, unknown> | null };

export async function consultarAssistenteIa(mensagem: string, contexto: string[]): Promise<RespostaIa | null> {
  // Em desenvolvimento, tenta a Edge Function automaticamente; se o segredo ainda não
  // estiver configurado no Supabase, o Assistente HBS mantém o fluxo local sem quebrar a UX.
  const habilitada = import.meta.env.VITE_HBS_AI_ENABLED === 'true' || import.meta.env.DEV;
  if (!habilitada) return null;
  const { data, error } = await supabase.functions.invoke('assistente-hbs', { body: { mensagem, contexto } });
  if (error || !data || typeof data.mensagem !== 'string') return null;
  return data as RespostaIa;
}
