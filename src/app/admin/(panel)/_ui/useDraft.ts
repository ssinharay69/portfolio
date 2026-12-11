'use client';
import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from 'react';
import type { z } from 'zod';
import { fieldErrors, type FieldErrors, type SaveResult } from '@/lib/admin/schemas';

export type Toast = { id: number; text: string; bad?: boolean; show: boolean } | null;

/**
 * Editor state for one admin screen.
 * - `draft` is what the form shows; `dirty` is true when it differs from what was last saved.
 * - save(): validates with the shared schema first (instant field errors), then calls the
 *   Server Action, which validates again and returns the stored state.
 * - Ctrl/Cmd+S saves; leaving the page (reload, close, or an in-app link) with unsaved
 *   changes asks first.
 */
export function useDraft<T>(initial: T, schema: z.ZodType<T>, action: (input: unknown) => Promise<SaveResult<T>>) {
  const [saved, setSaved] = useState(initial);
  const [draft, setDraft] = useState(initial);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [toast, setToast] = useState<Toast>(null);
  const [pending, startTransition] = useTransition();
  const dirty = useMemo(() => JSON.stringify(draft) !== JSON.stringify(saved), [draft, saved]);

  const toastTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const say = useCallback((text: string, bad?: boolean) => {
    setToast({ id: Date.now(), text, bad, show: true });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast((t) => (t ? { ...t, show: false } : t)), 3600);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  const save = useCallback(() => {
    if (!dirty || pending) return;
    const parsed = schema.safeParse(draft);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      say('Some fields need fixing before this can be saved.', true);
      return;
    }
    startTransition(async () => {
      const res = await action(parsed.data).catch((): SaveResult<T> => ({ ok: false, message: 'Could not reach the server. Check your connection and try again.' }));
      if (res.ok) {
        setSaved(res.data);
        setDraft(res.data);
        setErrors({});
        say('Saved. The site shows it on the next page load.');
      } else {
        setErrors(res.errors ?? {});
        say(res.message, true);
      }
    });
  }, [action, dirty, draft, pending, say, schema]);

  const discard = useCallback(() => {
    setDraft(saved);
    setErrors({});
    say('Changes discarded.');
  }, [saved, say]);

  // keyboard save; the ref keeps the listener stable while `save` changes
  const saveRef = useRef(save);
  useEffect(() => {
    saveRef.current = save;
  }, [save]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        saveRef.current();
      }
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, []);

  // don't lose work: browser leave, and in-app links (Next's client navigation skips beforeunload)
  useEffect(() => {
    if (!dirty) return;
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || a.origin !== location.origin || e.defaultPrevented) return;
      if (!confirm('You have unsaved changes. Leave this page without saving?')) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    addEventListener('beforeunload', onLeave);
    document.addEventListener('click', onClick, true);
    return () => {
      removeEventListener('beforeunload', onLeave);
      document.removeEventListener('click', onClick, true);
    };
  }, [dirty]);

  // field errors stay until the next save attempt re-checks them
  const update = useCallback((fn: (d: T) => T) => setDraft(fn), []);
  const err = useCallback((path: string) => errors[path], [errors]);

  return { draft, update, dirty, pending, save, discard, err, errors, toast, hasErrors: Object.keys(errors).length > 0 };
}

export type Draft<T> = ReturnType<typeof useDraft<T>>;

/** Immutable helpers for ordered lists. */
export const move = <T,>(arr: T[], from: number, to: number) => {
  if (to < 0 || to >= arr.length) return arr;
  const next = arr.slice();
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x);
  return next;
};
export const replaceAt = <T,>(arr: T[], i: number, patch: Partial<T>) => arr.map((x, k) => (k === i ? { ...x, ...patch } : x));
export const removeAt = <T,>(arr: T[], i: number) => arr.filter((_, k) => k !== i);
