import { useParams } from 'react-router-dom';
import { ClienteFicha } from '@/components/crm/ClienteFicha';

/** Rota direta /clientes/:clienteId — continua existindo exatamente como antes (linkável,
 *  bookmarkable) pra tudo que já navega pra cá. A ficha em si mora em ClienteFicha.tsx, reaproveitada
 *  também pelo painel lateral do Hub de Clientes. */
export default function ClienteDetailPage() {
  const { clienteId } = useParams<{ clienteId: string }>();
  if (!clienteId) return null;
  return <ClienteFicha clienteId={clienteId} showBackLink />;
}
