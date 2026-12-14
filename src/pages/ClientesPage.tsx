import { ClientesHub } from '@/components/crm/ClientesHub';
import { SubTabs } from '@/components/SubTabs';
import { CLIENTES_TABS } from '@/lib/navigation';
import { useShell } from '@/hooks/use-shell';

export default function ClientesPage() {
  const shell = useShell();
  return (
    <div className="flex flex-col gap-[14px]">
      <SubTabs items={CLIENTES_TABS} />
      <ClientesHub refreshSignal={shell.refreshKey} />
    </div>
  );
}
