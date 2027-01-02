import { describe, expect, it } from 'vitest';
import { messageHtml, senderFor } from '@/lib/messages/notify';

describe('senderFor', () => {
  it('puts the visitor name on the sender line and keeps the address', () => {
    expect(senderFor('Asha', 'Devfolio <hello@sayantansinharay.dev>')).toBe(
      '"Asha via Devfolio" <hello@sayantansinharay.dev>'
    );
    expect(senderFor('Asha', 'onboarding@resend.dev')).toBe('"Asha via Devfolio" <onboarding@resend.dev>');
  });

  it('strips characters that could break the header', () => {
    expect(senderFor('A"<b>\r\nc', 'Devfolio <x@y.dev>')).toBe('"Abc via Devfolio" <x@y.dev>');
    expect(senderFor('  ', 'Devfolio <x@y.dev>')).toBe('"Devfolio" <x@y.dev>');
  });
});

describe('messageHtml', () => {
  it('escapes what the visitor typed', () => {
    const html = messageHtml({ name: '<b>x</b>', email: 'a@b.co', about: 'hire', subject: '', text: '<script>1</script>' });
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });
});
