import { ClientesHub } from '@/components/crm/ClientesHub';
import { useShell } from '@/hooks/use-shell';

export default function ClientesPage() {
  const shell = useShell();
  return <ClientesHub refreshSignal={shell.refreshKey} />;
}
