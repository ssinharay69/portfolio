import { loadResume, loadSwitches } from '@/lib/admin/load';
import { PageHead } from '../_ui/PageHead';
import { SettingsEditor } from './SettingsEditor';

export default async function Page() {
  const [switches, resume] = await Promise.all([loadSwitches(), loadResume()]);
  return (
    <>
      <PageHead slug="settings" />
      <SettingsEditor initial={switches} resume={resume} />
    </>
  );
}
