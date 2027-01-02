/**
 * Join class names, skipping falsy ones: cx('hint', bad && 'bad').
 * Safer than `hint${bad ? ' bad' : ''}`: the Tailwind Prettier plugin trims spaces inside
 * className strings, which silently glued those classes together ("hintbad").
 */
export const cx = (...names: (string | false | null | undefined)[]) =>
  names.filter(Boolean).join(' ');
