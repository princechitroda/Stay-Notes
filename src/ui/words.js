/** Wrap each word so CSS can bring a line in word by word. Spaces stay real, so it still reads and copies as text. */
export function splitWords(el) {
  const words = el.textContent.trim().split(/\s+/);
  el.style.setProperty('--n', words.length);
  el.classList.add('words');
  el.replaceChildren(
    ...words.flatMap((word, i) => {
      const span = document.createElement('span');
      span.textContent = word;
      span.style.setProperty('--i', i);
      return i ? [' ', span] : [span];
    }),
  );
}
