import { useShell } from '@/hooks/use-shell';
import { TasksPage as TasksPageComponent } from '@/components/TasksPage';
import { SubTabs } from '@/components/SubTabs';
import { EQUIPE_TABS } from '@/lib/navigation';

export default function TarefasPage() {
  const shell = useShell();
  return (
    <div className="flex flex-col gap-[14px]">
      <SubTabs items={EQUIPE_TABS} />
      <TasksPageComponent
        initialTask={shell.pendingNewTask}
        onConsumed={shell.consumePendingNewTask}
      />
    </div>
  );
}
