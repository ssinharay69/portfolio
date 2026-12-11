import { loadProfile } from '@/lib/admin/load';
import { PageHead } from '../_ui/PageHead';
import { ProfileEditor } from './ProfileEditor';

export default async function Page() {
  const initial = await loadProfile();
  return (
    <>
      <PageHead slug="profile" />
      <ProfileEditor initial={initial} />
    </>
  );
}
