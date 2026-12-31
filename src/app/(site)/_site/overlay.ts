/**
 * Lay a copy of the text in `el` exactly over it, word by word, for effects that change characters
 * (the scroll-in wave, the hover decode). The real text keeps its place, see-through while
 * `data-ty="play"` is set (site.css; set it before calling), so lines can't wrap differently and nothing moves when the
 * copy goes. `el` holds one text node. `fill` puts each word's characters in; `from` is where the
 * word starts in the text. Returns the copy; the caller removes it.
 */
export function layOver(el: HTMLElement, fill: (word: HTMLElement, text: string, from: number) => void) {
  const node = el.firstChild as Text;
  const text = node.data;
  const range = document.createRange();
  const rectsOf = (from: number, to: number) => {
    range.setStart(node, from);
    range.setEnd(node, to);
    return range.getClientRects();
  };
  // each word's place; one that is itself broken over two lines (at a hyphen, say) counts as two
  const words: { from: number; to: number; box: DOMRect }[] = [];
  for (const m of text.matchAll(/\S+/g)) {
    const end = m.index + m[0].length;
    let from = m.index;
    if (rectsOf(from, end).length > 1) {
      for (let i = from + 1; i < end; i++) {
        if (rectsOf(from, i + 1).length < 2) continue;
        words.push({ from, to: i, box: rectsOf(from, i)[0] });
        from = i;
      }
    }
    const box = rectsOf(from, end)[0];
    if (box) words.push({ from, to: end, box });
  }

  const copy = document.createElement('span');
  copy.className = 'ty-wave';
  copy.setAttribute('aria-hidden', 'true');
  el.append(copy);
  const origin = copy.getBoundingClientRect();
  for (const { from, to, box } of words) {
    const word = document.createElement('span');
    word.className = 'ty-word';
    word.style.cssText = `left:${box.left - origin.left}px;top:${box.top - origin.top}px;line-height:${box.height}px`;
    fill(word, text.slice(from, to), from);
    copy.append(word);
  }
  return copy;
}
