import { ClientesHub } from '@/components/crm/ClientesHub';
import { SubTabs, Segmentos } from '@/components/SubTabs';
import { CLIENTES_TABS, CLIENTES_VISOES } from '@/lib/navigation';
import { useShell } from '@/hooks/use-shell';

export default function ClientesPage() {
  const shell = useShell();
  return (
    <div className="flex flex-col gap-[14px]">
      <SubTabs items={CLIENTES_TABS} />
      <Segmentos grupos={[CLIENTES_VISOES]} />
      <ClientesHub refreshSignal={shell.refreshKey} />
    </div>
  );
}
