/* Small, shared movements. Everything here moves or fades finished pixels, so the browser never has to lay the page out again. */
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export const EASE = 'cubic-bezier(.2,.8,.2,1)';

// The coloured highlight behind the chosen button. It slides to wherever .on is.
const place = (box, still) => {
  let t = box.querySelector(':scope > .thumb'); if (!t) { t = document.createElement('i'); t.className = 'thumb'; box.append(t); still = true; }
  const on = [...box.children].find(b => b.classList.contains('on') && b.offsetWidth); t.style.opacity = on ? 1 : 0; if (!on) return;
  if (still || t.dataset.gone) t.style.transition = 'none'; delete t.dataset.gone;
  t.style.width = on.offsetWidth + 'px'; t.style.height = on.offsetHeight + 'px'; t.style.transform = `translate(${on.offsetLeft}px,${on.offsetTop}px)`;
  if (t.style.transition) { t.offsetWidth; t.style.transition = ''; }
};
const seen = new WeakSet();
export const glide = box => { if (!seen.has(box)) { seen.add(box); new ResizeObserver(() => place(box, true)).observe(box); } place(box); };

// A picture grows from its card into the drawing screen while the real page gets ready behind it.
export const fly = (src, from, to) => {
  const g = document.createElement('img'); g.src = src; g.alt = ''; g.className = 'ghost'; Object.assign(g.style, { left: to.x + 'px', top: to.y + 'px', width: to.w + 'px', height: to.h + 'px' }); document.body.append(g);
  const a = g.animate([{ transform: `translate(${from.left - to.x}px,${from.top - to.y}px) scale(${from.width / to.w},${from.height / to.h})` }, { transform: 'none' }], { duration: calm() ? 0 : 300, easing: EASE });
  return { done: a.finished.catch(() => {}), remove: () => g.remove() };
};
