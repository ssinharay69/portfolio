'use client';
import { useEffect, useRef, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { Archive, ArchiveRestore, Mail, MailOpen, Reply, Trash2 } from 'lucide-react';
import { deleteMessage, updateMessage, type MessageChange } from '@/lib/admin/actions';
import type { MessageRow } from '@/lib/admin/load';
import { Split, ToastView } from '../_ui/controls';
import type { Toast } from '../_ui/useDraft';

type Box = 'inbox' | 'archived';

const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/**
 * Inbox | Archived list on the left, the open message on the right.
 * Opening a message marks it read. Changes show at once and are then saved;
 * if saving fails the change is undone and a toast says so.
 */
export function MessagesView({ messages, emailOn }: { messages: MessageRow[]; emailOn: boolean }) {
  const router = useRouter();
  const [rows, setRows] = useState(messages);
  const [prev, setPrev] = useState(messages);
  if (prev !== messages) {
    // fresh data from the server (after router.refresh): adopt it
    setPrev(messages);
    setRows(messages);
  }
  const [box, setBox] = useState<Box>('inbox');
  const [openId, setOpenId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [toast, setToast] = useState<Toast>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const say = (text: string, bad = false) => {
    setToast({ id: Date.now(), text, bad, show: true });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast((t) => (t ? { ...t, show: false } : t)), 3600);
  };

  const shown = rows.filter((m) => (box === 'archived' ? m.archived : !m.archived));
  const selected = shown.findIndex((m) => m.id === openId);
  const open = shown[selected];
  const unread = rows.filter((m) => !m.read && !m.archived).length;

  const change = (id: string, patch: MessageChange, okText?: string) => {
    const before = rows.find((m) => m.id === id);
    if (!before) return;
    setRows((r) => r.map((m) => (m.id === id ? { ...m, ...patch } : m)));
    startTransition(async () => {
      const res = await updateMessage(id, patch);
      if (!res.ok) {
        setRows((r) => r.map((m) => (m.id === id ? before : m)));
        say(res.message ?? 'That change was not saved.', true);
        return;
      }
      if (okText) say(okText);
      router.refresh(); // updates the unread badge in the sidebar
    });
  };

  const select = (i: number) => {
    const m = shown[i];
    if (!m) return;
    setOpenId(m.id);
    if (!m.read) change(m.id, { read: true });
  };

  const remove = (m: MessageRow) => {
    if (!window.confirm(`Delete the message from ${m.name} for good? This can't be undone.`))
      return;
    startTransition(async () => {
      const res = await deleteMessage(m.id);
      if (!res.ok) return say(res.message ?? 'The message was not deleted.', true);
      setRows((r) => r.filter((x) => x.id !== m.id));
      setOpenId(null);
      say('Message deleted');
      router.refresh();
    });
  };

  const tabs = (
    <div className="seg" role="group" aria-label="Show">
      {(['inbox', 'archived'] as const).map((b) => (
        <button
          key={b}
          type="button"
          aria-pressed={box === b}
          onClick={() => (setBox(b), setOpenId(null))}
        >
          {b === 'inbox' ? `Inbox${unread ? ` (${unread})` : ''}` : 'Archived'}
        </button>
      ))}
    </div>
  );

  return (
    <>
      <div className="msg-top">
        {tabs}
        {emailOn ? null : (
          <span className="hint">
            Email alerts are off: add <code>RESEND_API_KEY</code> to get each new message by email.
            Messages are saved either way.
          </span>
        )}
      </div>
      {rows.length === 0 ? (
        <section className="panel">
          <div className="empty">
            <div className="ic">
              <Mail className="lucide" aria-hidden="true" />
            </div>
            <b>No messages yet</b>
            When someone runs <code>message</code> in the site&apos;s terminal, it shows up here.
          </div>
        </section>
      ) : (
        <Split
          items={shown}
          selected={selected}
          onSelect={select}
          search
          title={(m) => m.name}
          sub={(m) => m.subject || m.text}
          tags={(m) => (
            <>
              {!m.read ? <span className="dot-unread" aria-label="unread" /> : null}
              <span className="tag">{m.about}</span>
            </>
          )}
          header={
            open ? (
              <span className="msg-acts">
                <a
                  className="btn btn-s"
                  href={`mailto:${open.email}?subject=${encodeURIComponent(open.subject ? `Re: ${open.subject}` : `Re: your message on my portfolio`)}`}
                >
                  <Reply className="lucide" aria-hidden="true" />
                  Reply
                </a>
                <button
                  type="button"
                  className="ico"
                  title={open.read ? 'Mark unread' : 'Mark read'}
                  aria-label={open.read ? 'Mark unread' : 'Mark read'}
                  onClick={() => change(open.id, { read: !open.read })}
                >
                  {open.read ? (
                    <Mail className="lucide" aria-hidden="true" />
                  ) : (
                    <MailOpen className="lucide" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  className="ico"
                  title={open.archived ? 'Move to inbox' : 'Archive'}
                  aria-label={open.archived ? 'Move to inbox' : 'Archive'}
                  onClick={() => (
                    change(
                      open.id,
                      { archived: !open.archived },
                      open.archived ? 'Moved to inbox' : 'Archived'
                    ),
                    setOpenId(null)
                  )}
                >
                  {open.archived ? (
                    <ArchiveRestore className="lucide" aria-hidden="true" />
                  ) : (
                    <Archive className="lucide" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  className="ico del"
                  title="Delete"
                  aria-label="Delete"
                  onClick={() => remove(open)}
                >
                  <Trash2 className="lucide" aria-hidden="true" />
                </button>
              </span>
            ) : null
          }
        >
          {open ? (
            <div className="msg">
              <dl className="msg-meta">
                <dt>From</dt>
                <dd>
                  {open.name} &lt;<a href={`mailto:${open.email}`}>{open.email}</a>&gt;
                </dd>
                <dt>About</dt>
                <dd>{open.about}</dd>
                {open.subject ? (
                  <>
                    <dt>Subject</dt>
                    <dd>{open.subject}</dd>
                  </>
                ) : null}
                <dt>Sent</dt>
                <dd>{when(open.createdAt)}</dd>
                <dt>Email alert</dt>
                <dd>{open.emailed ? 'sent' : 'not sent'}</dd>
              </dl>
              <p className="msg-text">{open.text}</p>
            </div>
          ) : null}
        </Split>
      )}
      <ToastView toast={toast} />
    </>
  );
}
