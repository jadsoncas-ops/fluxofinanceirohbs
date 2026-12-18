import { ClientesHub } from '@/components/crm/ClientesHub';
import { SubTabs } from '@/components/SubTabs';
import { CLIENTES_TABS } from '@/lib/navigation';
import { useShell } from '@/hooks/use-shell';

export default function ClientesPage() {
  const shell = useShell();
  return (
    <div className="max-w-[1160px] mx-auto flex flex-col gap-5 pb-14 animate-hbs-in">
      <SubTabs items={CLIENTES_TABS} />
      <ClientesHub refreshSignal={shell.refreshKey} />
    </div>
  );
}
