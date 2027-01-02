import { loadMessages } from '@/lib/admin/load';
import { PageHead } from '../_ui/PageHead';
import { MessagesView } from './MessagesView';

export default async function Page() {
  const messages = await loadMessages();
  return (
    <>
      <PageHead slug="messages" />
      <MessagesView messages={messages} emailOn={Boolean(process.env.RESEND_API_KEY)} />
    </>
  );
}
