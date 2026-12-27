/* The Home and Library screens: pages to colour, folders, and drawings already started. */
import { Pages } from './pages.js';
import { glide } from './ui.js';
import { Art, MyPages, Folders, durable, uid } from './store.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, ...kids) => { const n = document.createElement(tag); if (cls) n.className = cls; n.append(...kids); return n; };
const button = (cls, text, go) => { const b = el('button', cls, text); b.onclick = go; return b; };
const DOTS = '<svg class="i" viewBox="0 0 24 24"><path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="3.5"/></svg>', TICK = '<svg class="i" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" stroke-width="3"/></svg>', FOLDER = '<svg class="i" viewBox="0 0 24 24"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/></svg>';
const byName = (a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

export const initLibrary = ({ toast, startPage, startBuiltIn, resume, importFiles, prefs, savePrefs }) => {
  let tab = 'home', folder = null, picking = null, drawn = 0;
  const guard = fn => async (...a) => { try { return await fn(...a); } catch { toast('That could not be saved. The device may be out of space.', 5000); } };

  /* ---------- pop-up menu and name box ---------- */
  const closeSheet = () => { $('sheetBox').hidden = true; };
  const openSheet = (title, ...kids) => { $('sheetTitle').textContent = title; $('sheetBody').replaceChildren(...kids); $('sheetBox').hidden = false; };
  $('sheetBox').onclick = e => { if (e.target === $('sheetBox')) closeSheet(); }; $('sheetClose').onclick = closeSheet;
  addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });
  const act = (text, go, cls = '') => button('act ' + cls, text, () => { closeSheet(); go(); });
  // Deleting needs a second tap on the same button.
  const actDelete = (text, go) => { const b = button('act bad', text, () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Tap again to delete'; return; } closeSheet(); go(); }); return b; };
  const askName = (title, value, go) => {
    const i = el('input', 'name'), f = el('form', '', i, el('button', 'pill go', 'Save')); i.id = 'nameInput'; i.value = value; i.maxLength = 40; i.ariaLabel = 'Name'; i.autocomplete = 'off'; i.enterKeyHint = 'done';
    f.onsubmit = e => { e.preventDefault(); const v = i.value.trim(); if (!v) return i.focus(); document.activeElement?.blur(); closeSheet(); go(v); }; openSheet(title, f); i.focus(); i.select();
  };

  /* ---------- pages ---------- */
  const shots = {}; // small pictures of the built-in pages, drawn once and one at a time
  const shot = p => shots[p.id] ||= new Promise(ok => setTimeout(() => { const c = document.createElement('canvas'); c.width = 420; c.height = 560; Pages.render(c, p.draw); ok(shots[p.id] = c.toDataURL('image/jpeg', .9)); }, 15 * drawn++));
  const picture = p => { const i = new Image(), u = p.thumb || shot(p); i.alt = ''; if (typeof u === 'string') i.src = u; else { i.className = 'wait'; u.then(q => { i.src = q; i.className = ''; }); } return i; };
  const load = async () => {
    const [mine, folders] = await Promise.all([MyPages.all(), Folders.all()]), ids = new Set(folders.map(f => f.id)), home = p => ids.has(p?.folder) ? p.folder : null, at = new Map(mine.map(p => [p.id, p]));
    const own = mine.filter(p => p.line).sort((a, b) => b.added - a.added).map(p => ({ ...p, own: true, folder: home(p) }));
    return { folders: folders.sort((a, b) => byName(a.name, b.name)), pages: [...own, ...Pages.list.map(p => ({ id: p.id, title: p.name, draw: p.draw, folder: home(at.get(p.id)) }))] };
  };
  const move = guard(async (list, to) => { for (const p of list) await MyPages.put({ ...(await MyPages.get(p.id)), id: p.id, folder: to }); picking = null; await showPages(); toast(to ? 'Moved' : 'Moved back to Pages'); });
  const newFolder = then => askName('New folder', '', guard(async name => { const f = { id: 'f-' + uid(), name, added: Date.now() }; await Folders.put(f); then ? await then(f) : await showPages(); }));
  const chooseFolder = async list => {
    const { folders } = await load(), here = list.length === 1 ? list[0].folder : folder;
    openSheet(list.length === 1 ? 'Move to' : `Move ${list.length} pictures to`, ...(here ? [act('Pages (no folder)', () => move(list, null))] : []), ...folders.filter(f => f.id !== here).map(f => act(f.name, () => move(list, f.id))), act('New folder', () => newFolder(f => move(list, f.id)), 'new'));
  };
  const pageMenu = p => openSheet(p.title, act('Move to a folder', () => chooseFolder([p])), ...(p.own ? [
    act('Rename', () => askName('Rename picture', p.title, guard(async title => { await MyPages.put({ ...(await MyPages.get(p.id)), title }); showPages(); }))),
    actDelete('Delete this picture', guard(async () => { await MyPages.del(p.id); showPages(); toast('Deleted. Drawings you started from it are still in the Library.', 4000); }))] : []));
  const folderMenu = f => openSheet(f.name, act('Rename', () => askName('Rename folder', f.name, guard(async name => { await Folders.put({ ...f, name }); showPages(); }))),
    actDelete('Delete folder, keep pictures', guard(async () => { for (const p of await MyPages.all()) if (p.folder === f.id) await MyPages.put({ ...p, folder: null }); await Folders.del(f.id); folder = null; showPages(); toast('Folder deleted. Its pictures are back in Pages.', 3500); })));

  const card = (title, pic, go, more, note) => {
    const t = el('span', 'cap', el('b', '', title)); if (note) t.append(el('small', '', note)); const b = el('button', '', pic, t); b.onclick = () => go(pic); const d = el('div', 'card', b);
    if (more) { const m = el('button', 'dots'); m.innerHTML = DOTS; m.ariaLabel = 'Options for ' + title; m.onclick = more; d.append(m); } return d;
  };
  const showPages = async () => {
    const { folders, pages } = await load(), f = folders.find(q => q.id === folder); if (!f) folder = null;
    const list = pages.filter(p => p.folder === folder);
    $('pagesTitle').textContent = f ? f.name : 'Pages'; $('folderBack').hidden = !f; $('folderMenu').hidden = !f; $('newFolder').hidden = !!f || !!picking;
    $('select').textContent = picking ? 'Cancel' : 'Select'; $('select').hidden = !list.length; $('folderMenu').onclick = () => folderMenu(f);
    $('pages').replaceChildren(
      ...(f || picking ? [] : folders.map(q => { const inside = pages.filter(p => p.folder === q.id), m = el('span', 'mosaic', ...inside.slice(0, 4).map(picture)); if (!inside.length) m.innerHTML = FOLDER; const d = card(q.name, m, () => { folder = q.id; showPages().then(fade); $('pagesTitle').scrollIntoView({ block: 'nearest' }); }, () => folderMenu(q), inside.length === 1 ? '1 picture' : inside.length + ' pictures'); d.classList.add('folder'); return d; })),
      ...list.map(p => {
        if (!picking) return card(p.title, picture(p), pic => p.own ? startPage(p.id, pic) : startBuiltIn(p.title, p.draw, pic), () => pageMenu(p));
        const d = card(p.title, picture(p), () => { picking.has(p.id) ? picking.delete(p.id) : picking.set(p.id, p); mark(); }), k = el('span', 'tick'), mark = () => { const on = picking.has(p.id); d.classList.toggle('picked', on); d.firstChild.ariaPressed = on; pickBar(); }; k.innerHTML = TICK; d.append(k); d.firstChild.ariaPressed = picking.has(p.id); d.classList.toggle('picked', picking.has(p.id)); return d;
      }));
    $('pagesEmpty').hidden = !!list.length || !f; pickBar();
  };
  const pickBar = () => { $('pickBar').hidden = !picking || tab !== 'home'; if (picking) { $('pickCount').textContent = picking.size + ' selected'; $('pickMove').disabled = !picking.size; } };
  const fade = () => $('pages').animate([{ opacity: 0 }, { opacity: 1 }], 160);
  $('folderBack').onclick = () => { folder = null; picking = null; showPages().then(fade); }; $('newFolder').onclick = () => newFolder();
  $('select').onclick = () => { picking = picking ? null : new Map(); showPages(); }; $('pickMove').onclick = () => chooseFolder([...picking.values()]);

  $('importFile').onchange = async e => {
    const files = [...e.target.files]; e.target.value = ''; if (!files.length) return; const to = folder, made = []; let bad = 0;
    for (const [n, f] of files.entries()) { toast(files.length > 1 ? `Adding ${n + 1} of ${files.length}` : 'Adding your page', 20000); try { const p = await importFiles(f); await MyPages.put({ ...p, id: 'p-' + uid(), folder: to, added: Date.now() + n }); made.push(p); } catch { bad++; } }
    await showPages(); toast(bad ? `${bad === files.length ? 'That' : bad} could not be added. Try a PNG or JPEG.` : made.length > 1 ? `${made.length} pictures added` : 'Added. Tap it to start colouring.', 3500);
    $('pages').querySelector('.card:not(.folder)')?.scrollIntoView({ block: 'center' });
  };

  /* ---------- library ---------- */
  const when = t => new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
  const showArt = async () => {
    const all = (await Art.all()).sort((a, b) => b.updated - a.updated), list = all.filter(a => prefs.shelf === 'done' ? a.finished : prefs.shelf === 'going' ? !a.finished : true);
    document.querySelectorAll('[data-shelf]').forEach(b => { const on = b.dataset.shelf === prefs.shelf; b.classList.toggle('on', on); b.ariaPressed = on; });
    glide($('shelfTabs')); $('mineEmpty').hidden = !!list.length; $('emptyGo').hidden = !!all.length;
    [$('emptyTitle').textContent, $('emptyText').textContent] = !all.length ? ['Your drawings will live here', 'Start any page and it saves here by itself.'] : prefs.shelf === 'done' ? ['Nothing finished yet', 'Tap the dots under a drawing to mark it as finished.'] : ['All done', 'Every drawing is finished.'];
    $('mine').replaceChildren(...list.map(a => { const i = new Image(); i.src = a.thumb; i.alt = ''; const d = card(a.title, i, pic => resume(a.id, pic), () => artMenu(a), (a.finished ? 'Finished, ' : 'In progress, ') + when(a.updated)); if (a.finished) { const k = el('span', 'tick'); k.innerHTML = TICK; d.append(k); d.classList.add('picked'); } return d; }));
  };
  const change = (id, patch) => guard(async () => { await Art.put({ ...(await Art.get(id)), ...patch }); showArt(); })();
  const artMenu = a => openSheet(a.title, act(a.finished ? 'Mark as in progress' : 'Mark as finished', () => change(a.id, { finished: !a.finished })), act('Rename', () => askName('Rename drawing', a.title, title => change(a.id, { title }))),
    act('Add the blank page to Pages', guard(async () => { await addFrom(a, 'p-' + uid()); toast('Added to Pages on Home'); })), actDelete('Delete this drawing', guard(async () => { await Art.del(a.id); showArt(); })));
  document.querySelectorAll('[data-shelf]').forEach(b => b.onclick = () => { prefs.shelf = b.dataset.shelf; savePrefs(); showArt(); });

  // A drawing keeps its own line art, so its uncoloured page can be recovered from it.
  const addFrom = async (a, id) => { const i = new Image(), u = URL.createObjectURL(a.line); i.src = u; await i.decode(); const c = document.createElement('canvas'); c.width = 420; c.height = 560; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 420, 560); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, 420, 560); URL.revokeObjectURL(u); await MyPages.put({ id, title: a.title, folder: null, added: a.updated || Date.now(), line: a.line, thumb: c.toDataURL('image/jpeg', .85) }); };
  // Pictures imported before Pages could hold them only exist inside drawings. Give each one a page, once.
  const adopt = async () => {
    const known = new Set([...Pages.list.map(p => p.name), 'My mandala', 'My garden', 'My quilt', 'Blank paper']), have = new Set((await MyPages.all()).map(p => p.title));
    for (const a of await Art.all()) if (!known.has(a.title) && !have.has(a.title)) { await addFrom(a, 'p-' + a.id); have.add(a.title); }
  };

  /* ---------- switching screens ---------- */
  const spot = {}; // how far down each screen was, so coming back lands in the same place
  const show = async t => { // null hides both while she is colouring
    for (const k of ['home', 'library']) if (!$(k).hidden) spot[k] = $(k).scrollTop;
    if (t) tab = t; $('home').hidden = t !== 'home'; $('library').hidden = t !== 'library'; $('tabs').hidden = !t; closeSheet();
    document.querySelectorAll('[data-go]').forEach(b => { const on = b.dataset.go === tab; b.classList.toggle('on', on); on ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'); });
    if (!t) { picking = null; $('pickBar').hidden = true; return; } glide($('tabs')); $(t).scrollTop = spot[t] || 0; await (t === 'home' ? showPages() : showArt()); $(t).scrollTop = spot[t] || 0;
  };
  document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { if (b.dataset.go === 'home' && tab === 'home') { folder = null; $('home').scrollTo({ top: 0, behavior: 'smooth' }); } picking = null; show(b.dataset.go); });
  $('emptyGo').onclick = () => show('home');
  durable().then(ok => { if (!ok) $('storeNote').textContent = 'This browser is not letting the app keep drawings. Save each picture before you close it.'; });
  const start = async () => { await show('home'); if (!prefs.adopted) { try { await adopt(); prefs.adopted = true; savePrefs(); await showPages(); } catch { /* tried again next time */ } } };
  return { show, back: () => show(tab), start, adopt, refresh: () => tab === 'home' ? showPages() : showArt() };
};
