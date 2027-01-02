import { loadCommands } from '@/lib/admin/load';
import { PageHead } from '../_ui/PageHead';
import { TerminalEditor } from './TerminalEditor';

export default async function Page() {
  const initial = await loadCommands();
  return (
    <>
      <PageHead slug="terminal" />
      <TerminalEditor initial={initial} />
    </>
  );
}
