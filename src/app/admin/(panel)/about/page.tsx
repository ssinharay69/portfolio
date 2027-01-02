import { loadAbout } from '@/lib/admin/load';
import { PageHead } from '../_ui/PageHead';
import { AboutEditor } from './AboutEditor';

export default async function Page() {
  const initial = await loadAbout();
  return (
    <>
      <PageHead slug="about" />
      <AboutEditor initial={initial} />
    </>
  );
}
