// PlayTheClipse workbench. Eclipse style perspectives, views, editors, and the
// browser JVM host that compiles and runs Java, SQL and web applications.

import { Editor } from './editor.js';
import { VirtualDesktop } from './desktop.js';
import { selectDesktopResources, SWING_DEMO, usesJavaGui } from './desktop-protocol.js';
import { bindMobileLayout, isMobileLayout, showMobilePane } from './mobile.js';
import { Workspace, makeZip, readZip, download, SAMPLES, EXAMPLES } from './project.js';
import { Host, classInfo, hasMain } from './host.js';
import { translateJsp } from './jsp.js';
import { createWebFileSystem, dataUrl, embedWebAssets, expandJspIncludes, previewRequest, projectUrl, resolveWebRoute, seedExample, snapshotDocument, webTarget } from './web-project.js';
import { languageOf, JAVA_COMPLETIONS } from './highlight.js';

const $ = (sel) => document.querySelector(sel);
const icon = (name) => `icons/${name.replace(/\.png$/, '')}.png`;

const state = {
  ws: new Workspace(),
  host: null,
  editors: new Map(),
  activePath: null,
  activePage: null,
  desktop: null,
  desktopRun: 0,
  perspective: 'java',
  problems: [],
  markers: new Map(),
  expanded: new Set(),
  selectedTree: null,
  leftView: 'explorer',
  rightView: 'outline',
  bottomView: 'problems',
  console: [],
  webProject: 'StudentWeb',
  webAddress: projectUrl('StudentWeb'),
  webSessions: new Map(),
  webSeeds: new Map(),
  webNavigation: 0,
  server: { running: false, published: false, sessionId: '', cookie: '', port: 8080, log: [], modules: [] },
  db: { ready: false, tables: [], sequences: [] },
  sqlResults: null,
  busy: 0,
  history: []
};

const setStatus = (text) => { $('#status-message').textContent = text; };

function toast(text, ms = 3200) {
  const t = $('#toast');
  t.innerHTML = text;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { t.hidden = true; }, ms);
}

function stamp() {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
}

function logConsole(text, kind = '') {
  const lines = String(text).split('\n');
  for (const line of lines) state.console.push({ line, kind, time: stamp() });
  if (state.console.length > 2000) state.console.splice(0, state.console.length - 2000);
  if (state.bottomView === 'console') renderConsole();
  else markConsoleActivity();
}

function markConsoleActivity() {
  const tab = document.querySelector('.b-tab[data-view="console"]');
  if (tab && !tab.classList.contains('active')) tab.classList.add('flash');
}

function clearConsole() {
  state.console = [];
  renderConsole();
}

// ---------------------------------------------------------------- utilities

function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === 'class') node.className = v;
    else if (k === 'html') node.innerHTML = v;
    else if (k === 'text') node.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v !== null && v !== undefined && v !== false) node.setAttribute(k, v);
  }
  for (const c of children.flat()) {
    if (c === null || c === undefined) continue;
    node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
  }
  node.appendText = (t) => { node.appendChild(document.createTextNode(t)); return node; };
  return node;
}

function img(name, cls = '') {
  return el('img', { src: icon(name), alt: '', class: cls });
}

function modal({ title, body, buttons, width }) {
  const layer = $('#modal-layer');
  layer.hidden = false;
  const m = layer.querySelector('.modal');
  if (width) m.style.width = width + 'px';
  layer.querySelector('.modal-title').textContent = title;
  const bodyEl = layer.querySelector('.modal-body');
  bodyEl.innerHTML = '';
  if (typeof body === 'string') bodyEl.innerHTML = body;
  else if (body) bodyEl.appendChild(body);
  const btnWrap = layer.querySelector('.modal-buttons');
  btnWrap.innerHTML = '';
  const close = () => { layer.hidden = true; };
  for (const b of buttons || [{ label: 'Close' }]) {
    const btn = el('button', { class: b.primary ? 'primary' : '', text: b.label });
    btn.addEventListener('click', () => {
      const keep = b.onClick ? b.onClick(bodyEl) : false;
      if (!keep) close();
    });
    btnWrap.appendChild(btn);
  }
  layer.querySelector('.modal-backdrop').onclick = close;
  const firstInput = bodyEl.querySelector('input,select,textarea');
  if (firstInput) setTimeout(() => firstInput.focus(), 30);
  return { close, body: bodyEl };
}

function promptText({ title, label, value = '', hint = '', okLabel = 'OK', onOk }) {
  const wrap = el('div');
  wrap.appendChild(el('label', { text: label }));
  const input = el('input', { type: 'text', value });
  wrap.appendChild(input);
  if (hint) wrap.appendChild(el('div', { class: 'hint', text: hint }));
  modal({
    title,
    body: wrap,
    buttons: [
      { label: 'Cancel' },
      {
        label: okLabel, primary: true, onClick: () => {
          const v = input.value.trim();
          if (!v) return true;
          onOk(v);
          return false;
        }
      }
    ]
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const v = input.value.trim();
      if (v) { onOk(v); $('#modal-layer').hidden = true; }
    }
  });
}

// -------------------------------------------------------------- workbench UI

function applyTheme(dark) {
  document.body.classList.toggle('theme-dark', dark);
  document.body.classList.toggle('theme-light', !dark);
  $('#theme-label').textContent = dark ? 'Dark' : 'Classic';
  localStorage.setItem('playtheclipse.theme', dark ? 'dark' : 'light');
}

function setBusy(on, text) {
  state.busy += on ? 1 : -1;
  if (state.busy < 0) state.busy = 0;
  const jvmEl = $('#status-jvm');
  if (state.busy > 0) {
    jvmEl.textContent = text || '작업 중...';
    jvmEl.className = 'status-item busy';
  } else {
    jvmEl.textContent = state.host && state.host.started ? 'JVM: 실행 중' : 'JVM: 대기 중';
    jvmEl.className = 'status-item' + (state.host && state.host.started ? ' live' : '');
  }
}

function buildExplorer() {
  const view = $('#view-explorer');
  const isDb = state.perspective === 'db';
  view.innerHTML = '';
  const title = el('div', { class: 'view-title' });
  title.appendChild(img(isDb ? 'jsbook_obj' : 'prj_obj'));
  title.appendChild(el('span', { text: isDb ? 'Data Source Explorer' : 'Package Explorer' }));
  const tools = el('div', { class: 'view-tools' });
  if (isDb) {
    tools.appendChild(el('button', { title: 'Open SQL Scrapbook', 'aria-label': 'Open SQL Scrapbook', html: '<span style="font-size:11px">SQL</span>', onclick: () => openScrapbook() }));
    tools.appendChild(el('button', { title: 'Refresh database', html: `<img src="${icon('refresh.png')}">`, onclick: () => refreshDbInfo(true) }));
    tools.appendChild(el('button', { title: 'Reset student database', html: `<img src="${icon('delete_edit.png')}">`, onclick: resetDatabase }));
  } else {
    tools.appendChild(el('button', { title: 'Collapse All', html: `<img src="${icon('collapseall.png')}">`, onclick: () => { state.expanded.clear(); renderExplorerBody(); } }));
    tools.appendChild(el('button', { title: 'Refresh', html: `<img src="${icon('refresh.png')}">`, onclick: () => { renderExplorerBody(); toast('워크스페이스를 새로 고쳤습니다.'); } }));
    tools.appendChild(el('button', { title: 'New Project', html: `<img src="${icon('new_wiz.png')}">`, onclick: () => newProjectDialog() }));
  }
  title.appendChild(tools);
  view.appendChild(title);
  const search = el('div', { class: 'explorer-toolbar' });
  const filter = el('input', { placeholder: isDb ? 'Filter tables' : 'Filter files (Ctrl+F)', spellcheck: 'false' });
  filter.addEventListener('input', () => renderExplorerBody(filter.value));
  search.appendChild(filter);
  view.appendChild(search);
  const body = el('div', { class: 'view-body' });
  body.id = 'explorer-body';
  view.appendChild(body);
  renderExplorerBody();
}

function projectIcon(kind) {
  if (kind === 'web') return 'prj_obj';
  if (kind === 'db') return 'jsbook_obj';
  return 'prj_obj';
}

function fileIcon(path) {
  if (path.endsWith('.java')) return 'jcu_obj';
  if (path.endsWith('.jsp') || path.endsWith('.html')) return 'file_obj';
  if (path.endsWith('.sql')) return 'jsbook_obj';
  if (path.endsWith('.xml')) return 'file_obj';
  return 'file_obj';
}

function renderExplorerBody(filter = '') {
  const body = $('#explorer-body');
  if (!body) return;
  if (state.perspective === 'db') { renderDataSourceExplorer(body, filter); return; }
  body.innerHTML = '';
  const tree = el('div', { class: 'tree' });
  const lower = filter.toLowerCase();
  for (const project of state.ws.projects()) {
    const key = 'p:' + project.name;
    const open = state.expanded.has(key) || !!filter;
    const matchesProject = !lower || project.name.toLowerCase().includes(lower);
    const fileMatches = project.files.filter(f => !lower || f.path.toLowerCase().includes(lower) || matchesProject);
    if (lower && !fileMatches.length) continue;
    tree.appendChild(treeRow({
      icon: projectIcon(project.kind),
      label: project.name,
      depth: 0,
      open,
      hasChildren: true,
      selected: state.selectedTree === key,
      onClick: () => { state.selectedTree = key; toggleExpand(key); },
      onDblClick: () => toggleExpand(key, true),
      onContext: (e) => projectContext(e, project)
    }));
    if (!open) continue;
    const renderLevel = (files, depth, parentPath) => {
      const folders = new Map();
      const direct = [];
      for (const f of files) {
        const rest = parentPath ? f.path.slice(parentPath.length + 1) : f.path;
        if (!rest) continue;
        const slash = rest.indexOf('/');
        if (slash < 0) direct.push({ file: f, name: rest, depth: depth + 1 });
        else {
          const folder = rest.slice(0, slash);
          if (!folders.has(folder)) folders.set(folder, []);
          folders.get(folder).push(f);
        }
      }
      for (const folder of Array.from(folders.keys()).sort()) {
        const fullFolder = parentPath ? parentPath + '/' + folder : folder;
        const fkey = project.name + '/' + fullFolder;
        const fOpen = state.expanded.has(fkey) || !!filter || parentPath === '';
        tree.appendChild(treeRow({
          icon: 'folder_obj', label: folder, depth: depth + 1, open: fOpen, hasChildren: true,
          selected: state.selectedTree === fkey,
          onClick: () => { state.selectedTree = fkey; toggleExpand(fkey); },
          onContext: (e) => folderContext(e, project, fullFolder)
        }));
        if (fOpen) renderLevel(folders.get(folder), depth + 1, fullFolder);
      }
      for (const d of direct.sort((a, b) => a.name.localeCompare(b.name))) {
        tree.appendChild(fileRow(project, d.file, d.name, depth + 1));
      }
    };
    renderLevel(fileMatches, 0, '');
    if (!project.files.length) tree.appendChild(el('div', { class: 'tree-empty', text: '  (파일 없음, 우클릭으로 새 파일)' }));
  }
  body.appendChild(tree);
}

function fileRow(project, file, name, depth) {
  const full = project.name + '/' + file.path;
  let row = null;
  row = treeRow({
    icon: fileIcon(file.path), label: name, depth, selected: state.selectedTree === full, data: { path: full },
    onClick: () => {
      state.selectedTree = full;
      document.querySelectorAll('.tree-row.selected').forEach(r => r.classList.remove('selected'));
      if (row) row.classList.add('selected');
      if (isMobileLayout()) openFileByPath(full);
    },
    onDblClick: () => { if (!isMobileLayout()) openFileByPath(full); },
    onContext: (e) => fileContext(e, project, file)
  });
  return row;
}

function treeRow({ icon: iconName, label, depth, open, hasChildren, selected, onClick, onDblClick, onContext, data }) {
  const row = el('div', { class: 'tree-row' + (selected ? ' selected' : '') });
  if (data) for (const [k, v] of Object.entries(data)) row.dataset[k] = v;
  row.style.paddingLeft = (4 + depth * 12) + 'px';
  const tw = el('span', { class: 'twisty', text: hasChildren ? (open ? '▾' : '▸') : '' });
  row.appendChild(tw);
  row.appendChild(img(iconName));
  row.appendChild(el('span', { class: 'label', text: label }));
  if (onContext) {
    const actions = el('button', { type: 'button', class: 'mobile-row-actions', 'aria-label': label + ' 작업', text: '⋯' });
    actions.addEventListener('click', e => {
      e.stopPropagation();
      const r = actions.getBoundingClientRect();
      onContext({ clientX: r.left, clientY: r.bottom });
    });
    row.appendChild(actions);
  }
  row.addEventListener('click', onClick || (() => {}));
  if (onDblClick) row.addEventListener('dblclick', onDblClick);
  row.addEventListener('contextmenu', (e) => { e.preventDefault(); if (onContext) onContext(e); });
  return row;
}

function toggleExpand(key, forceOpen) {
  if (state.expanded.has(key) && !forceOpen) state.expanded.delete(key);
  else state.expanded.add(key);
  renderExplorerBody();
}

function projectContext(e, project) {
  showContext(e, [
    { label: 'New Class...', action: () => newFileDialog(project.name, 'class') },
    { label: 'New JSP File...', action: () => newFileDialog(project.name, 'jsp') },
    { label: 'New SQL Worksheet...', action: () => newFileDialog(project.name, 'sql') },
    { sep: true },
    { label: 'Build Project', action: () => project.kind === 'web' ? buildWebProject(true, project.name) : buildProject(project) },
    { label: 'Run', action: () => runProject(project) },
    { sep: true },
    { label: 'Delete', action: () => { if (confirm(`프로젝트 ${project.name}을(를) 삭제할까요?`)) { state.ws.deleteProject(project.name); renderExplorerBody(); } } }
  ]);
}

function folderContext(e, project, path) {
  showContext(e, [
    { label: 'New File...', action: () => newFileDialog(project.name, 'file', path + '/') },
    { label: 'New Class...', action: () => newFileDialog(project.name, 'class', path + '/') }
  ]);
}

function fileContext(e, project, file) {
  const full = project.name + '/' + file.path;
  showContext(e, [
    { label: 'Open', action: () => openFileByPath(full) },
    { label: 'Open With SQL Editor', action: () => openFileByPath(full, { forceSql: true }) },
    { sep: true },
    { label: 'Run', action: () => runFile(full) },
    { label: 'Run on Server', action: () => runWebFile(full) },
    { sep: true },
    { label: 'Rename...', action: () => renameFileDialog(full) },
    { label: 'Delete', action: () => { if (confirm(`${file.path} 파일을 삭제할까요?`)) { state.ws.deleteFile(full); closeEditor(full); renderExplorerBody(); } } },
    { sep: true },
    { label: 'Export Project as ZIP...', action: () => exportZip() }
  ]);
}

function showContext(e, entries) {
  const menu = $('#context-menu');
  menu.innerHTML = '';
  for (const it of entries) {
    if (it.sep) { menu.appendChild(el('div', { class: 'menu-sep' })); continue; }
    const row = el('div', { class: 'menu-entry' });
    row.appendChild(el('span', { text: it.label }));
    row.addEventListener('click', () => { menu.hidden = true; it.action(); });
    menu.appendChild(row);
  }
  menu.style.left = Math.min(e.clientX, window.innerWidth - 260) + 'px';
  menu.style.top = Math.min(e.clientY, window.innerHeight - 30 * entries.length) + 'px';
  menu.hidden = false;
}

// -------------------------------------------------------------- data source

function renderDataSourceExplorer(body, filter = '') {
  body.innerHTML = '';
  const tree = el('div', { class: 'tree' });
  const rootOpen = true;
  tree.appendChild(treeRow({ icon: 'jsbook_obj', label: 'Database Connections', depth: 0, open: rootOpen, hasChildren: true, onClick: () => {} }));
  const connOpen = state.expanded.has('ds:studentdb');
  tree.appendChild(treeRow({
    icon: 'jar_obj', label: 'StudentDB [Oracle Database 11g XE]', depth: 1, open: connOpen, hasChildren: true,
    data: { ds: 'conn' },
    onClick: () => { toggleExpand('ds:studentdb'); if (!state.db.ready) refreshDbInfo(); }
  }));
  if (connOpen) {
    tree.appendChild(treeRow({ icon: 'folder_obj', label: 'Schemas', depth: 2, open: true, hasChildren: true, onClick: () => {} }));
    const schemaOpen = state.expanded.has('ds:student');
    tree.appendChild(treeRow({
      icon: 'folder_obj', label: 'STUDENT', depth: 3, open: schemaOpen, hasChildren: true,
      data: { ds: 'schema' },
      onClick: () => { toggleExpand('ds:student'); if (!state.db.ready) refreshDbInfo(); }
    }));
    if (schemaOpen) {
      const tablesOpen = state.expanded.has('ds:tables');
      tree.appendChild(treeRow({ icon: 'folder_obj', label: `Tables (${state.db.tables.length})`, depth: 4, open: tablesOpen, hasChildren: true, data: { ds: 'tables' }, onClick: () => toggleExpand('ds:tables') }));
      if (tablesOpen) {
        const lower = filter.toLowerCase();
        for (const t of state.db.tables) {
          if (lower && !t.name.toLowerCase().includes(lower)) continue;
          const tOpen = state.expanded.has('ds:t:' + t.name);
          tree.appendChild(treeRow({
            icon: 'jar_obj', label: `${t.name}  (${t.rows})`, depth: 5, open: tOpen, hasChildren: true, data: { ds: 'table', table: t.name },
            onClick: () => sampleTable(t.name),
            onDblClick: () => toggleExpand('ds:t:' + t.name),
            onContext: e => showContext(e, [
              { label: tOpen ? 'Hide Columns' : 'Show Columns', action: () => toggleExpand('ds:t:' + t.name) },
              { label: 'Run Query', action: () => sampleTable(t.name) }
            ])
          }));
          if (tOpen) {
            for (const c of t.columns) {
              tree.appendChild(treeRow({ icon: c.primaryKey ? 'field_public_obj' : 'methpub_obj', label: `${c.name}  ${c.type}${c.primaryKey ? '  PK' : ''}`, depth: 6, onClick: () => {} }));
            }
          }
        }
      }
      const seqOpen = state.expanded.has('ds:seq');
      tree.appendChild(treeRow({ icon: 'folder_obj', label: 'Sequences', depth: 4, open: seqOpen, hasChildren: true, onClick: () => toggleExpand('ds:seq') }));
      if (seqOpen) {
        for (const s of state.db.sequences) {
          tree.appendChild(treeRow({ icon: 'methpub_obj', label: `${s.name}  (NEXT ${s.next})`, depth: 5, onClick: () => {} }));
        }
      }
    }
  }
  if (!state.db.ready) {
    tree.appendChild(el('div', { class: 'tree-empty', text: '연결을 열면 브라우저 Wasm Oracle DB에 접속합니다.' }));
  }
  body.appendChild(tree);
}

async function refreshDbInfo(showToast) {
  setBusy(true, 'DB 메타데이터 조회 중...');
  try {
    const info = await state.host.dbinfo();
    if (info && info.ok) {
      state.db.ready = true;
      state.db.tables = info.tables;
      state.db.sequences = info.sequences || [];
      if (state.perspective === 'db') renderExplorerBody();
      if (showToast) toast(`Oracle Student DB: ${info.tables.length}개 테이블, ${info.tables.reduce((a, t) => a + t.rows, 0)}행`);
    } else {
      logConsole('DB 메타데이터를 읽지 못했습니다: ' + (info && info.error), 'err');
    }
  } finally {
    setBusy(false);
  }
}

async function sampleTable(name) {
  await runSql(`SELECT * FROM ${name}`);
}

async function resetDatabase() {
  state.webSeeds.clear();
  if (!confirm('교육용 Student DB를 초기 상태로 되돌릴까요? 변경한 데이터는 사라집니다.')) return;
  setBusy(true, 'DB 초기화 중...');
  try {
    const r = await state.host.resetDb();
    if (r.ok) {
      logConsole('Student DB를 초기 상태로 되돌렸습니다.', 'ok');
      await refreshDbInfo();
      toast('Student DB 초기화 완료');
    } else {
      logConsole('초기화 실패: ' + r.error, 'err');
    }
  } finally { setBusy(false); }
}

// -------------------------------------------------------------- editor area

function ensureEditorHost(path) {
  let hostEl = document.querySelector(`.editor-host[data-path="${CSS.escape(path)}"]`);
  if (hostEl) return hostEl;
  hostEl = el('div', { class: 'editor-host', 'data-path': path });
  $('#editor-area').appendChild(hostEl);
  return hostEl;
}

function openFileByPath(path, opts = {}) {
  const file = state.ws.find(path);
  if (!file) { toast('파일을 찾을 수 없습니다: ' + path); return; }
  if (state.editors.has(path)) { activateEditor(path); return; }
  const hostEl = ensureEditorHost(path);
  const language = opts.forceSql ? 'sql' : languageOf(file.path);
  const editor = new Editor(hostEl, {
    path: file.path,
    language,
    text: file.text,
    onChange: (text) => {
      const rec = state.editors.get(path);
      if (!rec) return;
      rec.dirty = text !== rec.savedText;
      state.ws.write(path, text);
      updateTab(path);
    },
    onSave: () => saveActive(),
    onCursor: ({ line, column }) => { $('#status-cursor').textContent = `Ln ${line}, Col ${column}`; }
  });
  editor.dictionary = buildDictionary();
  state.editors.set(path, { editor, dirty: false, hostEl, file, savedText: file.text });
  hostEl.classList.add('active');
  state.activePath = path;
  state.activePage = null;
  renderTabs();
  showEditorArea();
  updateOutline();
  applyMarkers(path);
  if (!isMobileLayout()) editor.focus();
  setStatus(path + ' 편집기 열림');
  return editor;
}

function sourcePath(file) {
  return file.path.startsWith('src/') ? file.path : 'src/' + file.path;
}

function buildDictionary() {
  const words = new Set(JAVA_COMPLETIONS);
  for (const f of state.ws.files()) {
    const m = /(?:class|interface|enum)\s+([A-Za-z0-9_]+)/.exec(f.text || '');
    if (m) words.add(m[1]);
  }
  for (const t of state.db.tables) {
    words.add(t.name);
    for (const c of t.columns) words.add(c.name);
  }
  return Array.from(words);
}

function activateEditor(path) {
  document.querySelector('.editor-host[data-desktop]')?.classList.remove('active');
  state.activePath = path;
  state.activePage = null;
  for (const [p, rec] of state.editors) rec.hostEl.classList.toggle('active', p === path);
  renderTabs();
  showEditorArea();
  updateOutline();
  const rec = state.editors.get(path);
  if (rec && !isMobileLayout()) rec.editor.focus();
}

function showEditorArea() {
  showMobilePane('editor');
  $('#welcome').classList.remove('active');
  const any = state.editors.size > 0 || state.activePage;
  $('#editor-tabs').style.display = any ? 'flex' : 'none';
}

function renderTabs() {
  const strip = $('#editor-tabs');
  strip.innerHTML = '';
  if (state.activePage) {
    const tab = el('div', { class: 'ed-tab active' });
    tab.appendChild(img(state.activePage.icon || 'file_obj'));
    tab.appendChild(el('span', { class: 'ed-tab-label', text: state.activePage.name }));
    tab.appendChild(el('span', { class: 'close', text: '✕', onclick: (e) => { e.stopPropagation(); closePage(); } }));
    tab.addEventListener('click', () => {});
    strip.appendChild(tab);
    strip.style.display = 'flex';
    return;
  }
  for (const [path, rec] of state.editors) {
    const name = path.split('/').pop().replace(/^.*:/, '');
    const tab = el('div', { class: 'ed-tab' + (path === state.activePath ? ' active' : '') });
    tab.title = path;
    tab.appendChild(img(fileIcon(rec.file.path)));
    tab.appendChild(el('span', { class: 'ed-tab-label', text: name }));
    if (rec.dirty) tab.appendChild(el('span', { class: 'dirty', text: '●' }));
    const close = el('span', { class: 'close', text: '✕' });
    close.addEventListener('click', (e) => { e.stopPropagation(); closeEditor(path); });
    tab.appendChild(close);
    tab.addEventListener('click', () => activateEditor(path));
    strip.appendChild(tab);
  }
  strip.style.display = state.editors.size ? 'flex' : 'none';
}

function updateTab(path) {
  renderTabs();
}

function closeEditor(path) {
  const rec = state.editors.get(path);
  if (!rec) return;
  rec.hostEl.remove();
  state.editors.delete(path);
  if (state.activePath === path) {
    state.activePath = state.editors.size ? Array.from(state.editors.keys()).pop() : null;
    if (state.activePath) activateEditor(state.activePath);
    else { showWelcome(); updateOutline(); }
  }
  renderTabs();
}

function saveActive() {
  const rec = state.editors.get(state.activePath);
  if (!rec) return toast('저장할 편집기가 없습니다.');
  state.ws.write(state.activePath, rec.editor.getText());
  rec.savedText = rec.editor.getText();
  rec.dirty = false;
  renderTabs();
  logConsole(`저장됨: ${rec.file.path}`, 'meta');
  setStatus('저장 완료: ' + rec.file.path);
}

function showWelcome() {
  document.querySelector('.editor-host[data-desktop]')?.classList.remove('active');
  showMobilePane('editor');
  state.activePath = null;
  for (const rec of state.editors.values()) rec.hostEl.classList.remove('active');
  const w = $('#welcome');
  w.innerHTML = `
    <div class="welcome-inner">
      <h1>Welcome to PlayTheClipse</h1>
      <p>브라우저에서 그대로 동작하는 Eclipse 워크벤치입니다. JDK 설치 없이 Wasm JVM이 Java를 컴파일하고 실행하며,
      Oracle 호환 Student DB와 Tomcat 8.5 서블릿, JSP까지 이 페이지 안에서 실행됩니다.</p>
      <h2>시작하기</h2>
      <div class="welcome-grid">
        <div class="welcome-card" data-act="run-hello"><b>Java 실행</b><span>HelloWasm.java를 열고 Ctrl+F11</span></div>
        <div class="welcome-card" data-act="open-sql"><b>SQL 실습</b><span>StudentDB 워크시트에서 Oracle SQL 실행</span></div>
        <div class="welcome-card" data-act="run-web"><b>웹 실행</b><span>StudentWeb의 JSP와 서블릿을 서버에서 실행</span></div>
        <button type="button" class="welcome-card" data-act="desktop"><b>가상 데스크톱</b><span>Java Swing 데모를 열어 입력과 두 번째 창을 시험</span></button>
        <button type="button" class="welcome-card" data-act="christmas">
          <img class="winter-preview" src="examples/christmas-preview.png" alt="" width="800" height="520">
          <b>Silent Night · 겨울 엽서</b><span>눈 내리는 크리스마스 트리 · Java 예제 실행</span>
        </button>
        <button type="button" class="welcome-card" data-act="examples"><b>예제 프로젝트</b><span>정보처리산업기사 JSP 실습 3종 불러오기</span></button>
        <div class="welcome-card" data-act="tour"><b>워크벤치 둘러보기</b><span>퍼스펙티브, 뷰, Console, Problems</span></div>
      </div>
      <h2>이 환경에 포함된 것</h2>
      <ul>
        <li>ECJ 3.26.0 (Eclipse Java compiler) 이 브라우저 JVM 안에서 .java를 실제로 컴파일</li>
        <li>Oracle 문법 호환 교육용 DB (STUDENT, COURSE, ENROLL, EMP, DEPT, SALGRADE)</li>
        <li>JDBC 드라이버 jdbc:oracle:thin:@localhost:1521:xe 로 같은 DB에 접속</li>
        <li>Tomcat v8.5 Server 뷰와 가상 HTTP (JSP, @WebServlet, 세션, 폼 GET/POST)</li>
      </ul>
    </div>`;
  w.classList.add('active');
  $('#editor-tabs').style.display = 'none';
  w.querySelectorAll('.welcome-card').forEach(card => {
    card.addEventListener('click', () => {
      const act = card.dataset.act;
      if (act === 'run-hello') runFile('HelloJava/src/HelloWasm.java');
      if (act === 'open-sql') openFileByPath('StudentDB/sql/student_queries.sql');
      if (act === 'run-web') runWebFile('StudentWeb/WebContent/index.jsp');
      if (act === 'examples') examplesDialog();
      if (act === 'desktop') runDesktopDemo();
      if (act === 'christmas') runChristmasDemo();
      if (act === 'tour') { setPerspective('jee'); setBottomView('servers'); }
    });
  });
}

function closePage() {
  if (state.activePage?.name === 'Virtual Desktop') stopDesktop();
  state.activePage = null;
  if (state.editors.size) activateEditor(Array.from(state.editors.keys()).pop());
  else showWelcome();
  renderTabs();
}

function openPage(name, contentHtml, iconName = 'file_obj') {
  document.querySelector('.editor-host[data-desktop]')?.classList.remove('active');
  showMobilePane('editor');
  for (const rec of state.editors.values()) rec.hostEl.classList.remove('active');
  $('#welcome').classList.remove('active');
  let hostEl = document.querySelector('.editor-host[data-page="1"]');
  if (!hostEl) {
    hostEl = el('div', { class: 'editor-host', 'data-page': '1' });
    $('#editor-area').appendChild(hostEl);
  }
  hostEl.innerHTML = `<div class="page">${contentHtml}</div>`;
  hostEl.classList.add('active');
  state.activePage = { name, icon: iconName };
  state.activePath = null;
  renderTabs();
  $('#editor-tabs').style.display = 'flex';
}

// ---------------------------------------------------------------- outline

function updateOutline() {
  const view = $('#view-outline');
  view.innerHTML = '';
  const title = el('div', { class: 'view-title' });
  title.appendChild(img('methpub_obj'));
  title.appendChild(el('span', { text: state.perspective === 'db' ? 'Properties' : 'Outline' }));
  const tools = el('div', { class: 'view-tools' });
  tools.appendChild(el('button', { title: 'Collapse All', html: `<img src="${icon('collapseall.png')}">`, onclick: () => updateOutline() }));
  title.appendChild(tools);
  view.appendChild(title);
  const body = el('div', { class: 'view-body' });
  view.appendChild(body);

  if (state.perspective === 'db') {
    body.appendChild(el('div', { class: 'tree' }, el('div', { class: 'tree-empty', text: 'SQL 워크시트를 선택하면 실행 계획과 결과 요약이 표시됩니다.' })));
    return;
  }
  if (state.activePage && state.activePage.name === 'Web Browser') {
    body.appendChild(el('div', { class: 'tree-empty', text: '내장 브라우저가 Tomcat 가상 호스트의 페이지를 표시하고 있습니다.' }));
    return;
  }
  const rec = state.editors.get(state.activePath);
  if (!rec) {
    body.appendChild(el('div', { class: 'tree-empty', text: '편집기를 열면 구조가 표시됩니다.' }));
    return;
  }
  const text = rec.editor.getText();
  const lines = text.split('\n');
  const tree = el('div', { class: 'tree' });
  const pkg = /^\s*package\s+([A-Za-z0-9_.]+)/m.exec(text);
  if (pkg) tree.appendChild(treeRow({ icon: 'package_obj', label: pkg[1], depth: 0, onClick: () => {} }));
  const clsRe = /(?:^|\n)\s*(?:public\s+|final\s+|abstract\s+)*(class|interface|enum)\s+([A-Za-z0-9_]+)/g;
  let m;
  while ((m = clsRe.exec(text))) {
    const line = text.slice(0, m.index + m[0].length).split('\n').length;
    tree.appendChild(treeRow({ icon: 'class_obj', label: m[2] + '  (' + m[1] + ')', depth: pkg ? 1 : 0, onClick: () => { showMobilePane('editor'); rec.editor.setCursor(line, 1); } }));
    const members = [];
    lines.forEach((l, i) => {
      const t = l.trim();
      if (/^(public|private|protected)\s+.*\(.*\)\s*\{?$/.test(t) && !/\b(class|interface)\b/.test(t)) {
        const name = /([A-Za-z0-9_]+)\s*\(/.exec(t);
        if (name) members.push({ label: name[1] + '()', line: i + 1, kind: 'method' });
      }
    });
    for (const mem of members) {
      tree.appendChild(treeRow({ icon: 'methpub_obj', label: mem.label, depth: pkg ? 2 : 1, onClick: () => { showMobilePane('editor'); rec.editor.setCursor(mem.line, 1); } }));
    }
  }
  if (!tree.children.length) {
    tree.appendChild(el('div', { class: 'tree-empty', text: 'Java 구조를 찾지 못했습니다.' }));
  }
  body.appendChild(tree);
}

// ---------------------------------------------------------------- problems

function setProblems(list) {
  state.problems = list || [];
  state.markers.clear();
  for (const p of state.problems) {
    const path = normalizeDiagPath(p.file);
    if (!state.markers.has(path)) state.markers.set(path, []);
    state.markers.get(path).push(p);
  }
  for (const [path, rec] of state.editors) {
    const markers = (state.markers.get(path) || []).map(d => ({ line: d.line, column: charColumn(rec.editor.getText(), d.charStart), severity: d.severity, message: d.message, length: 8 }));
    rec.editor.setMarkers(markers);
  }
  renderProblems();
}

function normalizeDiagPath(file) {
  if (!file) return '';
  const cleaned = file.replace(/^src\//, '');
  const match = state.ws.files().find(f => f.path === cleaned || f.path.endsWith('/' + cleaned) || f.path === file);
  if (match) {
    const proj = state.ws.projectOf(match.path);
    return proj.name + '/' + match.path;
  }
  return file;
}

function charColumn(text, charStart) {
  if (charStart === undefined || charStart === null) return 0;
  const upto = text.slice(0, charStart);
  const idx = upto.lastIndexOf('\n');
  return charStart - idx - 1;
}

function applyMarkers(path) {
  const rec = state.editors.get(path);
  if (!rec) return;
  const markers = (state.markers.get(path) || []).map(d => ({ line: d.line, column: charColumn(rec.editor.getText(), d.charStart), severity: d.severity, message: d.message, length: 8 }));
  rec.editor.setMarkers(markers);
}

function renderProblems() {
  const host = document.querySelector('.b-view[data-view="problems"] .b-view-body');
  if (!host) return;
  const errors = state.problems.filter(p => p.severity !== 'WARNING').length;
  const warnings = state.problems.length - errors;
  host.innerHTML = '';
  const bar = el('div', { class: 'grid-toolbar' });
  bar.appendChild(el('span', { text: `Errors (${errors})` }));
  bar.appendChild(el('span', { text: `Warnings (${warnings})` }));
  bar.appendChild(el('span', { style: 'margin-left:auto', text: state.problems.length ? (isMobileLayout() ? '문제를 누르면 해당 줄로 이동합니다.' : '문제를 두 번 누르면 해당 줄로 이동합니다.') : 'Problems 뷰: 컴파일 문제가 없습니다.' }));
  host.appendChild(bar);
  for (const p of state.problems) {
    const row = el('div', { class: 'problem-row ' + (p.severity === 'WARNING' ? 'warning' : 'error') });
    row.appendChild(img(p.severity === 'WARNING' ? 'warning_obj' : 'error_obj'));
    row.appendChild(el('span', { class: 'msg', text: p.message }));
    row.appendChild(el('span', { class: 'loc', text: ` ${p.file}:${p.line}` }));
    const jump = () => {
      const path = normalizeDiagPath(p.file);
      openFileByPath(path);
      const rec = state.editors.get(path);
      if (rec) rec.editor.setCursor(p.line, 1);
    };
    row.addEventListener('click', () => { if (isMobileLayout()) jump(); });
    row.addEventListener('dblclick', () => { if (!isMobileLayout()) jump(); });
    host.appendChild(row);
  }
  const badge = document.querySelector('.b-tab[data-view="problems"] .badge');
  if (badge) {
    badge.textContent = state.problems.length;
    badge.classList.toggle('none', state.problems.length === 0);
  }
}

// ---------------------------------------------------------------- console

function renderConsole() {
  const host = document.querySelector('.b-view[data-view="console"] .b-view-body');
  if (!host) return;
  const near = host.scrollTop + host.clientHeight >= host.scrollHeight - 40;
  host.innerHTML = '';
  const pre = el('div', { class: 'console' });
  for (const entry of state.console) {
    const span = el('span', { class: entry.kind });
    span.textContent = entry.line + '\n';
    pre.appendChild(span);
  }
  host.appendChild(pre);
  if (near) host.scrollTop = host.scrollHeight;
}

// --------------------------------------------------------------- servers

function renderServers() {
  const host = document.querySelector('.b-view[data-view="servers"] .b-view-body');
  if (!host) return;
  host.innerHTML = '';
  const tree = el('div', { class: 'tree server-tree' });
  const s = state.server;
  const open = state.expanded.has('srv:tomcat');
  tree.appendChild(treeRow({
    icon: 'java_app',
    label: `Tomcat v8.5 Server at localhost  [${s.running ? 'Started, Synchronized' : 'Stopped'}]`,
    depth: 0, open, hasChildren: true,
    onClick: () => toggleExpand('srv:tomcat'),
    onDblClick: () => openServerEditor(),
    onContext: (e) => showContext(e, [
      { label: s.running ? 'Stop' : 'Start', action: () => s.running ? stopServer() : startServer() },
      { label: 'Restart', action: () => restartServer() },
      { label: 'Publish', action: () => publish() },
      { sep: true },
      { label: 'Properties', action: () => openServerEditor() }
    ])
  }));
  if (open) {
    for (const project of state.ws.projects().filter(p => p.kind === 'web')) {
      tree.appendChild(treeRow({
        icon: 'prj_obj', label: project.name + (project.name === state.webProject ? '  [Selected]' : ''), depth: 1,
        onDblClick: () => runWebFile(null, project.name),
        onClick: () => { state.webProject = project.name; renderServers(); },
        onContext: e => showContext(e, [
          { label: 'Run on Server', action: () => runWebFile(null, project.name) }
        ])
      }));
    }
  }
  host.appendChild(tree);
  const bar = el('div', { class: 'grid-toolbar' });
  bar.appendChild(el('span', { text: s.running ? `상태: Started, HTTP/1.1 ${s.port}` : '상태: Stopped' }));
  bar.appendChild(el('span', { style: 'margin-left:auto', text: s.log.length ? s.log[s.log.length - 1] : '' }));
  host.insertBefore(bar, tree);
  updateServerStatus();
}

function updateServerStatus() {
  const item = $('#status-server');
  item.textContent = state.server.running ? 'Tomcat: 실행 중' : 'Tomcat: 중지됨';
  item.className = 'status-item' + (state.server.running ? ' live' : '');
}

function serverLog(line) {
  state.server.log.push(`[${stamp()}] ${line}`);
  logConsole(`Tomcat: ${line}`, 'meta');
  if (state.bottomView === 'servers') renderServers();
}

async function startServer() {
  if (state.server.running) return;
  state.server.running = true;
  setBottomView('servers');
  serverLog('Starting Servlet Engine: Apache Tomcat/8.5.100 (browser runtime)');
  serverLog('The APR based Apache Tomcat Native library is not available in the browser runtime.');
  serverLog('Initializing ProtocolHandler ["http-nio-127.0.0.1-8080"]');
  serverLog('Starting ProtocolHandler ["http-nio-127.0.0.1-8080"]');
  serverLog('Server startup in 412 ms');
  serverLog('Tomcat v8.5 Server at localhost was started.');
  toast('Tomcat v8.5 Server가 시작되었습니다. 웹 프로젝트를 실행할 수 있습니다.');
  await publish();
}

function stopServer() {
  if (!state.server.running) return;
  state.server.running = false;
  serverLog('Stopping ProtocolHandler ["http-nio-127.0.0.1-8080"]');
  serverLog('Server stopped.');
  toast('Tomcat 서버를 중지했습니다.');
}

async function restartServer() {
  stopServer();
  await new Promise(r => setTimeout(r, 180));
  await startServer();
}

async function publish() {
  if (!state.server.running) { toast('먼저 서버를 시작하세요.'); return false; }
  setBusy(true, '웹 애플리케이션 배포 중...');
  try {
    const built = await buildWebProject(true);
    state.server.published = !!built.ok;
    if (built.ok) {
      serverLog(state.webProject + ': JSP와 서블릿을 브라우저 JVM에 배포했습니다.');
      serverLog(`Context ${new URL(projectUrl(state.webProject)).pathname} 준비 완료 (${built.classCount}개 클래스)`);
    } else {
      serverLog(state.webProject + ' 배포 실패, Problems 뷰를 확인하세요.');
      setBottomView('problems');
    }
    return built.ok;
  } finally { setBusy(false); }
}

function openServerEditor(section) {
  const s = state.server;
  const html = `
    <h1>Tomcat v8.5 Server at localhost</h1>
    <div class="banner">${`<img src="${icon('java_app')}">`}<div>서버가 ${s.running ? '<span class="tag green">Started</span>' : '<span class="tag red">Stopped</span>'} 상태입니다. 이 서버는 PlayTheClipse 브라우저 런타임 안에서 동작합니다.</div></div>
    <h2>Overview</h2>
    <table class="form">
      <tr><td>Server</td><td>Tomcat v8.5 Server at localhost</td></tr>
      <tr><td>Server Location</td><td>/files/ptc/tomcat (browser file system)</td></tr>
      <tr><td>HTTP/1.1 Port</td><td>8080</td></tr>
      <tr><td>Host name</td><td>localhost</td></tr>
      <tr><td>Catalina Base</td><td>/files/ptc/tomcat</td></tr>
      <tr><td>Modules</td><td>${state.ws.projects().filter(p => p.kind === 'web').length} Dynamic Web Projects</td></tr>
      <tr><td>Runtime</td><td><code>cheerpj</code> Wasm JVM, ECJ 3.26.0 compile on demand</td></tr>
    </table>
    <h2>Server Log</h2>
    <div class="console" style="max-height:180px;overflow:auto">${s.log.map(l => l.replace(/&/g, '&amp;').replace(/</g, '&lt;')).join('\n') || '서버를 시작하면 Catalina 로그가 표시됩니다.'}</div>`;
  openPage('Tomcat v8.5 Server at localhost', html, 'java_app');
}

// --------------------------------------------------------- web preview view

function webPreviewNode() {
  const wrap = el('div', { class: 'web-preview' });
  const bar = el('div', { class: 'web-bar' });
  const go = el('button', { class: 'link-btn', title: 'Go', text: '▶' });
  const home = el('button', { class: 'link-btn', title: 'Home', text: '⌂' });
  const input = el('input', { class: 'web-url', value: state.webAddress, spellcheck: 'false' });
  const openBtn = el('button', { class: 'link-btn' });
  openBtn.innerHTML = `<img src="${icon('link_to_editor.png')}">Open snapshot`;
  bar.append(go, home, input, openBtn);
  const frame = el('iframe', { class: 'web-frame', sandbox: 'allow-scripts allow-forms' });
  const status = el('div', { class: 'web-status', text: 'Tomcat 서버를 시작하고 주소를 열어 보세요.' });
  wrap.append(bar, frame, status);
  go.addEventListener('click', () => navigateWeb(input.value));
  home.addEventListener('click', () => navigateWeb(projectUrl(state.webProject)));
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') navigateWeb(e.target.value); });
  openBtn.addEventListener('click', () => {
    const html = state.lastWebHtml || '<p>페이지가 없습니다.</p>';
    // A snapshot cannot execute edited JSP HTML with the workbench origin.
    const url = URL.createObjectURL(new Blob([snapshotDocument(html)], { type: 'text/html;charset=utf-8' }));
    window.open(url, '_blank', 'noopener,noreferrer');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  });
  return wrap;
}

function renderWebPreview() {
  const view = document.querySelector('.b-view[data-view="browser"]');
  if (!view) return;
  const body = view.querySelector('.b-view-body');
  if (body.dataset.built) return;
  body.dataset.built = '1';
  body.innerHTML = '';
  body.appendChild(webPreviewNode());
  window.addEventListener('message', onPreviewMessage);
}

function openBrowserPage(url) {
  document.querySelector('.editor-host[data-desktop]')?.classList.remove('active');
  showMobilePane('editor');
  for (const rec of state.editors.values()) rec.hostEl.classList.remove('active');
  $('#welcome').classList.remove('active');
  let hostEl = document.querySelector('.editor-host[data-browser]');
  if (!hostEl) {
    hostEl = el('div', { class: 'editor-host', 'data-browser': '1' });
    $('#editor-area').appendChild(hostEl);
  }
  hostEl.classList.add('active');
  if (!hostEl.dataset.built) {
    hostEl.dataset.built = '1';
    hostEl.appendChild(webPreviewNode());
    window.addEventListener('message', onPreviewMessage);
  }
  state.activePage = { name: 'Web Browser', icon: 'link_to_editor' };
  state.activePath = null;
  renderTabs();
  $('#editor-tabs').style.display = 'flex';
  renderWebPreview();
  if (url) navigateWeb(url);
}

function onPreviewMessage(ev) {
  const d = ev.data;
  if (!d || !['submit', 'link'].includes(d.ptc) || ev.origin !== 'null') return;
  const frame = Array.from(document.querySelectorAll('.web-frame')).find(f => f.contentWindow === ev.source);
  if (!frame || frame.dataset.address !== state.webAddress) return;
  const request = previewRequest(state.webAddress, typeof d.destination === 'string' ? d.destination : '',
    d.ptc === 'submit' ? d.method : 'GET', d.ptc === 'submit' ? d.body : '');
  if (!request) return;
  const next = resolveWebRoute(state.ws, request.address);
  if (!next || next.project.name !== state.webProject) return;
  navigateWeb(request.address, request.method, request.body);
}

async function navigateWeb(address, method = 'GET', body = null) {
  const route = resolveWebRoute(state.ws, address);
  if (!route) { toast('워크벤치의 localhost:8080/app 주소를 입력하세요.'); return; }
  const { project, target, url } = route;
  state.webProject = project.name;
  if (!state.server.running) {
    const go = await new Promise(resolve => {
      modal({ title: 'Server is not running', body: '<p>Tomcat v8.5 Server가 중지되어 있습니다. 서버를 시작하시겠습니까?</p>', buttons: [{ label: 'Cancel', onClick: () => { resolve(false); return false; } }, { label: 'Start Server', primary: true, onClick: () => { resolve(true); return false; } }] });
    });
    if (!go) return;
    await startServer();
  }
  const navigation = ++state.webNavigation;
  const query = url.search;
  const path = url.pathname;
  setBusy(true, '페이지 실행 중...');
  document.querySelectorAll('.web-status').forEach(t => { t.textContent = `요청 중: ${method} ${path}${query}`; });
  try {
    const result = await serveWebRequest(project, target, method, path, query, body);
    if (!result || navigation !== state.webNavigation) return;
    state.webProject = project.name;
    state.webAddress = url.href;
    const html = (result.contentType || 'text/html').startsWith('text/html')
      ? embedWebAssets(result.body, target, result.fs, new URL(projectUrl(project.name)).pathname.replace(/\/$/, ''))
      : '<pre>' + result.body.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;') + '</pre>';
    state.lastWebHtml = html;
    if (result.sessionId) {
      state.webSessions.set(project.name, result.sessionId);
      state.server.sessionId = result.sessionId;
    }
    document.querySelectorAll('.web-url').forEach(i => { i.value = state.webAddress; });
    document.querySelectorAll('.web-frame').forEach(f => {
      f.dataset.address = state.webAddress;
      f.srcdoc = injectPreviewBridge(html);
    });
    document.querySelectorAll('.web-status').forEach(t => {
      t.textContent = `HTTP ${result.status} · ${result.contentType || 'text/html'} · ${result.elapsedMs || 0} ms · 세션 ${result.sessionId || '-'}`;
    });
    if (!result.ok && result.error) logConsole('서블릿 예외: ' + result.error, 'err');
  } catch (e) {
    if (navigation !== state.webNavigation) return;
    logConsole(project.name + ': ' + e.message, 'err');
    document.querySelectorAll('.web-status').forEach(t => { t.textContent = e.message; });
    toast(e.message);
  } finally { setBusy(false); }
}

function injectPreviewBridge(html) {
  const bridge = `<script>
    document.addEventListener('submit', function (e) {
      e.preventDefault();
      var form = e.target;
      var params = new URLSearchParams(new FormData(form));
      parent.postMessage({ ptc: 'submit', destination: form.getAttribute('action') || '', method: form.method.toUpperCase(), body: params.toString() }, '*');
    });
    document.addEventListener('click', function (e) {
      var link = e.target.closest ? e.target.closest('a[href]') : null;
      if (!link) return;
      var href = link.getAttribute('href');
      if (href && href[0] !== '#') {
        e.preventDefault();
        parent.postMessage({ ptc: 'link', destination: href }, '*');
      }
    });
  <\/script>`;
  return /<head[^>]*>/i.test(html) ? html.replace(/<head([^>]*)>/i, `<head$1>${bridge}`) : bridge + html;
}

async function prepareExample(project) {
  if (!project.seedText) return;
  if (!state.webSeeds.has(project.name)) {
    const attempt = seedExample(project, state.host).catch(e => {
      state.webSeeds.delete(project.name);
      throw e;
    });
    state.webSeeds.set(project.name, attempt);
  }
  await state.webSeeds.get(project.name);
}

async function serveWebRequest(project, target, method, path, query, body) {
  const fs = createWebFileSystem(project);
  const file = fs.getPublic(target);
  if (file?.mime) {
    if (file.encoding === 'base64') {
      const fragment = file.mime.startsWith('image/')
        ? `<img src="${dataUrl(file)}" alt="Workspace image" style="max-width:100%;height:auto">`
        : '<p>바이너리 파일입니다. ZIP으로 내보내 원본을 열 수 있습니다.</p>';
      return { ok: true, status: 200, contentType: 'text/html;charset=utf-8', body: fragment, fs };
    }
    return { ok: true, status: 200, contentType: file.mime, body: file.text, fs };
  }
  const built = await buildWebProject(false, project.name, fs);
  if (!built.ok) throw new Error('컴파일에 실패했습니다. Problems 또는 Console을 확인하세요.');
  const blocked = fs.get(target)?.privatePath || /^(?:WEB-INF|META-INF)(?:\/|$)/i.test(target);
  const className = !blocked && (file && built.jspClasses.get(file.path) ||
    built.servlets.find(s => (s.pattern.startsWith('/') ? s.pattern : '/' + s.pattern) === '/' + target)?.className);
  if (!className) return { ok: false, status: 404, body: '<h1>HTTP 404 · Not Found</h1><p>프로젝트에 이 페이지가 없습니다.</p>', fs };
  await prepareExample(project);
  const result = await state.host.web({
    sources: built.sources, className, method, uri: path, query, body, target,
    contextPath: new URL(projectUrl(project.name)).pathname.replace(/\/$/, ''),
    jsp: Object.fromEntries(built.jspClasses),
    resources: Object.fromEntries(fs.entries().map(f => [f.path, f.encoding === 'base64' ? { base64: f.text } : f.text])),
    sessionId: state.webSessions.get(project.name) || ''
  });
  if (result?.diagnostics?.length) setProblems(result.diagnostics);
  if (!result || !Number.isInteger(result.status)) throw new Error(result?.error || '브라우저 JVM 응답을 읽지 못했습니다.');
  return { ...result, fs };
}

// --------------------------------------------------------------- SQL

async function runSql(statement, opts = {}) {
  setBottomView('sqlresults');
  setBusy(true, 'SQL 실행 중...');
  try {
    const r = await state.host.sql(statement);
    state.sqlResults = { statements: statement, response: r, at: stamp() };
    renderSqlResults();
    if (r && r.ok) {
      const total = (r.results || []).reduce((a, x) => a + (x.rows ? x.rows.length : 0), 0);
      setStatus(`SQL 실행 완료: ${total}행`);
      await refreshDbInfo();
    } else {
      const msg = (r && r.error) || 'SQL 실행 실패';
      setStatus(msg);
      logConsole(msg, 'err');
    }
    return r;
  } finally { setBusy(false); }
}

function renderSqlResults() {
  const host = document.querySelector('.b-view[data-view="sqlresults"] .b-view-body');
  if (!host) return;
  host.innerHTML = '';
  const data = state.sqlResults;
  if (!data) {
    host.appendChild(el('div', { class: 'sql-message', text: 'SQL Scrapbook에서 문장을 실행하면 결과가 여기에 표시됩니다.' }));
    return;
  }
  const r = data.response || {};
  const bar = el('div', { class: 'grid-toolbar' });
  bar.appendChild(el('span', { text: `실행 시각 ${data.at}` }));
  bar.appendChild(el('span', { text: `JVM ${r.jvmMs || 0} ms` }));
  bar.appendChild(el('span', { style: 'margin-left:auto', text: r.ok ? '성공' : '오류' }));
  host.appendChild(bar);
  for (const st of r.results || []) {
    if (!st.ok) {
      host.appendChild(el('div', { class: 'sql-error', text: st.error }));
      continue;
    }
    if (st.columns && st.columns.length) {
      const wrap = el('div', { class: 'grid-wrap' });
      const table = el('table', { class: 'grid' });
      const thead = el('thead');
      const tr = el('tr');
      for (const c of st.columns) tr.appendChild(el('th', { text: c }));
      thead.appendChild(tr);
      table.appendChild(thead);
      const tbody = el('tbody');
      for (const row of st.rows) {
        const rtr = el('tr');
        row.forEach((v, i) => {
          const td = el('td', { text: v === null ? '(null)' : String(v) });
          if (typeof v === 'number') td.classList.add('num');
          if (v === null) td.style.color = 'var(--text-dim)';
          rtr.appendChild(td);
        });
        tbody.appendChild(rtr);
      }
      table.appendChild(tbody);
      wrap.appendChild(table);
      host.appendChild(wrap);
      host.appendChild(el('div', { class: 'sql-message', text: st.message || '' }));
    } else {
      host.appendChild(el('div', { class: 'sql-message', text: st.message || '완료' }));
    }
  }
}

// --------------------------------------------------------------- scrapbook

function openScrapbook(initialSql) {
  document.querySelector('.editor-host[data-desktop]')?.classList.remove('active');
  const path = 'Scrapbook/SQL Scrapbook.scrapbook';
  if (state.editors.has(path)) { activateEditor(path); return; }
  const hostEl = ensureEditorHost(path);
  hostEl.innerHTML = '';
  const wrap = el('div', { class: 'scrapbook' });
  const toolbar = el('div', { class: 'scrap-toolbar' });
  const runBtn = el('button', { class: 'link-btn' });
  runBtn.innerHTML = `<img src="${icon('run_exc.png')}">Execute SQL (Ctrl+Enter)`;
  toolbar.appendChild(runBtn);
  const clearBtn = el('button', { class: 'link-btn' });
  clearBtn.innerHTML = `<img src="${icon('clear.png')}">Clear`;
  toolbar.appendChild(clearBtn);
  toolbar.appendChild(el('span', { style: 'margin-left:auto;color:var(--text-dim)', text: 'Database: StudentDB (Oracle 11g XE, client side)' }));
  wrap.appendChild(toolbar);
  const edHost = el('div', { class: 'scrap-editor' });
  wrap.appendChild(edHost);
  const resHost = el('div', { class: 'scrap-results' });
  wrap.appendChild(resHost);
  hostEl.appendChild(wrap);

  const editor = new Editor(edHost, {
    path,
    language: 'sql',
    text: initialSql || '-- Ctrl+Enter 로 실행합니다.\nSELECT * FROM STUDENT;\n',
    onSave: () => {},
    onCursor: () => {}
  });
  editor.dictionary = buildDictionary();
  state.editors.set(path, { editor, dirty: false, hostEl, file: { path, text: editor.getText() } });
  state.activePath = path;
  state.activePage = null;
  for (const rec of state.editors.values()) rec.hostEl.classList.toggle('active', rec === state.editors.get(path));
  const run = async () => {
    const sql = editor.getText();
    await runSql(sql);
    renderScrapbookResults(resHost);
  };
  runBtn.addEventListener('click', run);
  clearBtn.addEventListener('click', () => { editor.setText(''); });
  editor.ta.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); run(); }
  });
  renderTabs();
  showEditorArea();
  if (!isMobileLayout()) editor.focus();
  renderScrapbookResults(resHost);
  return editor;
}

function renderScrapbookResults(host) {
  host.innerHTML = '';
  const data = state.sqlResults;
  if (!data) {
    host.appendChild(el('div', { class: 'sql-message', text: '결과 없음. 문장을 실행해 주세요.' }));
    return;
  }
  const r = data.response || {};
  for (const st of r.results || []) {
    if (!st.ok) { host.appendChild(el('div', { class: 'sql-error', text: st.error })); continue; }
    if (!st.columns || !st.columns.length) {
      host.appendChild(el('div', { class: 'sql-message', text: st.message || '' }));
      continue;
    }
    const table = el('table', { class: 'grid' });
    const thead = el('thead');
    const tr = el('tr');
    st.columns.forEach(c => tr.appendChild(el('th', { text: c })));
    thead.appendChild(tr);
    table.appendChild(thead);
    const tbody = el('tbody');
    for (const row of st.rows) {
      const rtr = el('tr');
      row.forEach(v => {
        const td = el('td', { text: v === null ? '(null)' : String(v) });
        if (typeof v === 'number') td.classList.add('num');
        rtr.appendChild(td);
      });
      tbody.appendChild(rtr);
    }
    table.appendChild(tbody);
    host.appendChild(table);
    host.appendChild(el('div', { class: 'sql-message', text: st.message || '' }));
  }
}

// ---------------------------------------------------------------- build/run

async function buildProject(project) {
  setBusy(true, '프로젝트 빌드 중...');
  try {
    const sources = project.files.filter(f => f.path.endsWith('.java')).map(f => ({ path: sourcePath(f), text: f.text }));
    if (!sources.length) { toast('빌드할 Java 파일이 없습니다.'); return { ok: true }; }
    const r = await state.host.compile(sources);
    setProblems(r.diagnostics || []);
    if (r.ok) {
      logConsole(`${project.name} 빌드 성공 (${(r.classes || []).length}개 클래스, ${r.compileMs || 0} ms)`, 'ok');
      setStatus(`${project.name} 빌드 성공`);
    } else {
      logConsole(`${project.name} 빌드 실패`, 'err');
      for (const d of r.diagnostics || []) logConsole(`  ${d.file}:${d.line} ${d.message}`, 'err');
      setBottomView('problems');
    }
    return r;
  } finally { setBusy(false); }
}

const webBuildCache = new Map();

async function buildWebProject(force, projectName = state.webProject, fs) {
  const project = state.ws.project(projectName);
  if (!project || project.kind !== 'web') return { ok: false };
  const sources = project.files.filter(f => f.path.endsWith('.java')).map(f => ({ path: sourcePath(f), text: f.text }));
  const jspClasses = new Map();
  fs ??= createWebFileSystem(project);
  const files = new Map(fs.entries().filter(f => f.encoding !== 'base64').map(f => [f.path, f.text]));
  try {
    for (const f of fs.entries().filter(x => x.ext === 'jsp' && x.encoding !== 'base64')) {
      const jsp = translateJsp(expandJspIncludes(f.text, f.path, files), f.path);
      jspClasses.set(f.path, jsp.className);
      sources.push({ path: 'src/jsp/' + jsp.className.split('.')[1] + '.java', text: jsp.source });
    }
  } catch (e) {
    logConsole(projectName + ': ' + e.message, 'err');
    return { ok: false };
  }
  const servlets = [];
  for (const f of project.files.filter(x => x.path.endsWith('.java'))) {
    const m = /@WebServlet\s*\(\s*(?:value\s*=\s*|urlPatterns\s*=\s*)?\{?\s*"([^"]+)"/.exec(f.text);
    if (m) servlets.push({ pattern: m[1], className: classInfo(f.text, 'Main').qualified, file: f.path });
  }
  const sig = JSON.stringify(sources.map(x => x.path + ':' + x.text));
  const cached = webBuildCache.get(projectName);
  if (!force && cached?.sig === sig) return cached.result;
  if (!sources.length) return { ok: true, sources, jspClasses, servlets, classCount: 0 };
  setBusy(true, '컴파일 중...');
  try {
    const r = await state.host.compile(sources);
    setProblems(r.diagnostics || []);
    if (!r.ok) {
      logConsole('웹 애플리케이션 컴파일 실패', 'err');
      webBuildCache.delete(projectName);
      return { ok: false, diagnostics: r.diagnostics };
    }
    const result = { ok: true, sources, jspClasses, servlets, classCount: (r.classes || []).length };
    webBuildCache.set(projectName, { sig, result });
    return result;
  } finally { setBusy(false); }
}

function getDesktopPage() {
  let host = document.querySelector('.editor-host[data-desktop]');
  if (host) return host;
  host = el('div', { class: 'editor-host', 'data-desktop': '1' });
  const panel = el('div', { class: 'ptc-desktop-panel' });
  const bar = el('div', { class: 'ptc-desktop-bar' });
  const stop = el('button', { type: 'button', text: 'Java 앱 중지', disabled: true, onclick: () => stopDesktop() });
  const status = el('span', { class: 'ptc-desktop-status', role: 'status', text: 'Swing 또는 AWT 프로그램을 실행해 보세요.' });
  bar.append(el('strong', { text: 'Virtual Desktop' }), stop, status);
  panel.append(bar);
  host.append(panel);
  $('#editor-area').append(host);
  state.desktop = { status, stop, runtime: new VirtualDesktop(panel, (stage, detail) => {
    if (stage === 'error') {
      state.desktop.runtime.stop();
      state.desktop.stop.disabled = true;
      state.desktop.status.textContent = detail;
      logConsole(detail, 'err');
    } else if (stage === 'booting') state.desktop.status.textContent = '격리된 Java 8 JVM을 초기화하는 중…';
    else if (stage === 'display') state.desktop.status.textContent = '가상 디스플레이에 Java 앱을 시작했어요.';
    else if (stage === 'returned') state.desktop.status.textContent = 'Java main 반환 완료. 열린 창은 계속 사용할 수 있어요.';
  }) };
  return host;
}

function showDesktopPage() {
  const page = getDesktopPage();
  document.querySelectorAll('.editor-host.active').forEach(host => host.classList.remove('active'));
  $('#welcome').classList.remove('active');
  page.classList.add('active');
  state.activePath = null;
  state.activePage = { name: 'Virtual Desktop', icon: 'java_app' };
  $('#editor-tabs').style.display = 'flex';
  showMobilePane('editor');
  renderTabs();
}

function stopDesktop() {
  state.desktopRun++;
  if (!state.desktop) return;
  state.desktop.runtime.stop();
  state.desktop.stop.disabled = true;
  state.desktop.status.textContent = 'Java 앱을 중지했습니다. 새 프로그램을 실행할 수 있어요.';
  if (state.activePage?.name !== 'Virtual Desktop') document.querySelector('.editor-host[data-desktop]')?.classList.remove('active');
}

function runDesktopDemo() {
  const project = 'SwingDesktop';
  const path = project + '/src/SwingDesktopDemo.java';
  if (!state.ws.project(project)) state.ws.createProject(project, 'java');
  if (!state.ws.find(path)) state.ws.createFile(path, SWING_DEMO);
  state.expanded.add('p:' + project);
  renderExplorerBody();
  return runFile(path, { desktop: true });
}

let christmasDemoIntake = null;
async function runChristmasDemo() {
  const project = 'WinterPostcard';
  const path = project + '/src/ChristmasTree.java';
  if (!christmasDemoIntake) {
    christmasDemoIntake = (async () => {
      if (!state.ws.find(path)) {
        setStatus('겨울 엽서 Java 소스를 불러오는 중…');
        const result = await fetch('examples/ChristmasTree.java');
        if (!result.ok) throw new Error('겨울 엽서 소스 HTTP ' + result.status);
        const text = await result.text();
        if (!state.ws.project(project)) state.ws.createProject(project, 'java');
        if (!state.ws.find(path)) state.ws.createFile(path, text);
      }
      state.expanded.add('p:' + project);
      renderExplorerBody();
      return runFile(path, { desktop: true });
    })().catch(error => {
      setStatus(error.message);
      logConsole(error.message, 'err');
    }).finally(() => { christmasDemoIntake = null; });
  }
  return christmasDemoIntake;
}

async function runVirtualDesktop(project, sources, mainClass) {
  showDesktopPage();
  state.desktop.runtime.stop();
  const token = ++state.desktopRun;
  const { status, stop, runtime } = state.desktop;
  status.textContent = mainClass + ' 컴파일 중…';
  stop.disabled = false;
  try {
    const result = await state.host.compileDesktop(sources);
    if (token !== state.desktopRun) return;
    setProblems(result.diagnostics || []);
    if (!result.ok) {
      stop.disabled = true;
      status.textContent = result.error || '컴파일 실패. Problems의 오류를 확인하세요.';
      setBottomView('problems');
      return;
    }
    status.textContent = '격리된 가상 데스크톱에 연결하는 중…';
    runtime.launch({ jar: result.jar, mainClass, resources: selectDesktopResources(project.files) });
  } catch (e) {
    if (token !== state.desktopRun) return;
    stop.disabled = true;
    status.textContent = e.message;
    logConsole(e.message, 'err');
  }
}

async function runFile(path, { desktop = false } = {}) {
  const file = state.ws.find(path);
  if (!file) return;
  if (file.path.endsWith('.sql')) { openFileByPath(path); return runSql(file.text); }
  if (file.path.endsWith('.jsp') || file.path.endsWith('.html')) { return runWebFile(path); }
  if (!file.path.endsWith('.java')) { openFileByPath(path); return; }
  const project = state.ws.projectOf(path);
  const sources = project.files.filter(f => f.path.endsWith('.java')).map(f => ({ path: sourcePath(f), text: f.text }));
  let entry = file;
  if (!hasMain(file.text)) {
    const withMain = project.files.find(f => /static\s+void\s+main\s*\(/.test(f.text));
    if (withMain) entry = withMain;
    else { toast('main 메서드를 찾지 못했습니다.'); return; }
  }
  const mainClass = classInfo(entry.text, 'Main').qualified;
  openFileByPath(path);
  if (desktop || usesJavaGui(entry.text)) return runVirtualDesktop(project, sources, mainClass);
  setBottomView('console');
  logConsole(`▶ 실행: ${mainClass} (${path})`, 'prompt');
  setBusy(true, 'Java 실행 중...');
  try {
    const r = await state.host.run({ sources, mainClass, args: [], stdin: '' });
    if (r.diagnostics && r.diagnostics.length) setProblems(r.diagnostics);
    if (r.phase === 'compile') {
      logConsole('컴파일 실패, Problems 뷰를 확인하세요.', 'err');
      for (const d of r.diagnostics || []) logConsole(`  ${d.file}:${d.line} ${d.message}`, 'err');
      setBottomView('problems');
      return;
    }
    if (r.stdout) logConsole(r.stdout.replace(/\n$/, ''), '');
    if (r.stderr) logConsole(r.stderr.replace(/\n$/, ''), 'err');
    if (r.exception) logConsole(r.exception, 'err');
    logConsole(`프로그램 종료 (exit ${r.exit}, JVM ${r.jvmMs} ms)`, r.ok ? 'ok' : 'err');
    state.history.push({ at: stamp(), what: 'run ' + mainClass, ok: r.ok });
    setStatus(r.ok ? `실행 완료: ${mainClass}` : `실행 오류: ${mainClass}`);
    if (!r.ok) setBottomView('console');
    await refreshDbInfo();
  } finally { setBusy(false); }
}

async function runProject(project) {
  if (project.kind === 'web') return runWebFile(null, project.name);
  const file = project.files.find(f => /static\s+void\s+main\s*\(/.test(f.text));
  if (!file) { toast('main 메서드를 가진 클래스가 없습니다.'); return; }
  return runFile(project.name + '/' + file.path);
}

async function runWebFile(path, projectName = state.webProject) {
  const file = path ? state.ws.find(path) : null;
  const project = state.ws.project(file?.project || projectName);
  if (project?.kind !== 'web') { toast('Dynamic Web Project를 선택하세요.'); return; }
  state.webProject = project.name;
  let target = file ? webTarget(file.path) : '';
  if (file?.path.endsWith('.java')) {
    const m = /@WebServlet\s*\(\s*(?:value\s*=\s*|urlPatterns\s*=\s*)?\{?\s*"([^"]+)"/.exec(file.text);
    target = m ? m[1].replace(/^\//, '') : '';
  }
  if (!state.server.running) await startServer();
  if (!state.server.running) return;
  setPerspective(state.perspective === 'java' ? 'jee' : state.perspective);
  setBottomView('servers');
  openBrowserPage();
  await navigateWeb(projectUrl(project.name, target));
}

// ---------------------------------------------------------------- dialogs

function examplesDialog() {
  const wrap = el('div');
  wrap.appendChild(el('p', { text: '예제를 선택하면 편집 가능한 Dynamic Web Project로 복사합니다. 원래 파일은 덮어쓰지 않습니다.' }));
  const picker = el('select', { 'aria-label': '예제 프로젝트' });
  for (const [id, template] of Object.entries(EXAMPLES)) {
    picker.appendChild(el('option', { value: id, text: `${id} · ${template.title}` }));
  }
  wrap.appendChild(picker);
  modal({
    title: 'Load Example Project', body: wrap,
    buttons: [{ label: 'Cancel' }, {
      label: 'Load Example', primary: true, onClick: () => {
        const name = state.ws.addExample(picker.value);
        if (!name) return true;
        state.expanded.add('p:' + name);
        setPerspective('jee');
        renderExplorerBody();
        openFileByPath(name + '/WebContent/index.jsp');
        toast(`${name} 예제를 불러왔습니다. Ctrl+F11로 실행하세요.`);
        return false;
      }
    }]
  });
}

function newProjectDialog() {
  const wrap = el('div');
  wrap.appendChild(el('label', { text: 'Project name' }));
  const name = el('input', { type: 'text', value: 'MyJavaProject' });
  wrap.appendChild(name);
  wrap.appendChild(el('label', { text: 'Project type' }));
  const kind = el('select');
  for (const [v, t] of [['java', 'Java Project'], ['web', 'Dynamic Web Project'], ['db', 'Database Development Project']]) {
    kind.appendChild(el('option', { value: v, text: t }));
  }
  wrap.appendChild(kind);
  wrap.appendChild(el('div', { class: 'hint', text: '프로젝트는 브라우저 localStorage에 저장됩니다.' }));
  modal({
    title: 'New Project', body: wrap,
    buttons: [
      { label: 'Cancel' },
      {
        label: 'Finish', primary: true, onClick: () => {
          const n = name.value.trim();
          if (!n) return true;
          if (!state.ws.createProject(n, kind.value)) { toast('같은 이름의 프로젝트가 있습니다.'); return true; }
          if (kind.value === 'java') state.ws.createFile(n + '/src/Main.java', 'public class Main {\n    public static void main(String[] args) {\n        System.out.println("Hello PlayTheClipse");\n    }\n}\n');
          if (kind.value === 'web') state.ws.createFile(n + '/WebContent/index.jsp', '<%@ page contentType="text/html; charset=UTF-8" %>\n<html><body><h1>Hello from JSP</h1></body></html>\n');
          if (kind.value === 'db') state.ws.createFile(n + '/sql/worksheet.sql', 'SELECT * FROM STUDENT;\n');
          renderExplorerBody();
          toast(`프로젝트 ${n} 생성 완료`);
          return false;
        }
      }
    ]
  });
}

function newFileDialog(projectName, type, prefix = '') {
  const project = state.ws.project(projectName);
  if (!project) return;
  const defaults = {
    class: { name: 'NewClass.java', folder: 'src/', text: 'public class NewClass {\n    public static void main(String[] args) {\n        System.out.println("Hello");\n    }\n}\n' },
    jsp: { name: 'page.jsp', folder: 'WebContent/', text: '<%@ page contentType="text/html; charset=UTF-8" %>\n<html><body><h1>JSP 페이지</h1></body></html>\n' },
    sql: { name: 'query.sql', folder: 'sql/', text: 'SELECT * FROM STUDENT;\n' },
    file: { name: 'notes.txt', folder: '', text: '' }
  };
  const d = defaults[type] || defaults.file;
  const wrap = el('div');
  wrap.appendChild(el('label', { text: 'Folder' }));
  const folder = el('input', { type: 'text', value: project.name + '/' + (prefix || d.folder) });
  wrap.appendChild(folder);
  wrap.appendChild(el('label', { text: 'File name' }));
  const name = el('input', { type: 'text', value: d.name });
  wrap.appendChild(name);
  modal({
    title: 'New ' + (type === 'class' ? 'Java Class' : type.toUpperCase() + ' File'),
    body: wrap,
    buttons: [
      { label: 'Cancel' },
      {
        label: 'Finish', primary: true, onClick: () => {
          const full = (folder.value.replace(/\/+$/, '') + '/' + name.value.trim()).replace(/^\/+/, '');
          const parts = full.split('/');
          const projName = parts[0] === project.name ? project.name : project.name;
          const rel = parts[0] === project.name ? parts.slice(1).join('/') : parts.join('/');
          let text = d.text;
          if (type === 'class') {
            const cls = rel.split('/').pop().replace(/\.java$/, '');
            text = d.text.replace(/NewClass/g, cls);
          }
          if (state.ws.createFile(projName + '/' + rel, text)) {
            renderExplorerBody();
            openFileByPath(projName + '/' + rel);
            toast('파일을 만들었습니다: ' + rel);
          } else {
            toast('이미 있거나 잘못된 경로입니다.');
          }
          return false;
        }
      }
    ]
  });
}

function renameFileDialog(full) {
  const file = state.ws.find(full);
  if (!file) return;
  promptText({
    title: 'Rename Resource',
    label: 'New name',
    value: file.path,
    onOk: (v) => {
      const project = state.ws.projectOf(path);
      state.ws.renameFile(file.path, v.replace(/^\/+/, ''));
      renderExplorerBody();
      closeEditor(full);
      openFileByPath(project.name + '/' + v.replace(/^\/+/, ''));
    }
  });
}

async function exportZip() {
  const files = state.ws.exportFiles();
  const blob = makeZip(files);
  download(blob, 'PlayTheClipseWorkspace.zip');
  logConsole(`ZIP 내보내기: ${files.length}개 파일`, 'meta');
  toast('워크스페이스를 ZIP으로 내보냈습니다.');
}

function importZip() {
  const input = el('input', { type: 'file', accept: '.zip' });
  input.addEventListener('change', async () => {
    const f = input.files[0];
    if (!f) return;
    try {
      const entries = await readZip(f);
      const n = state.ws.importFiles(entries);
      renderExplorerBody();
      toast(`${n}개 파일을 가져왔습니다.`);
      logConsole(`ZIP 가져오기 완료: ${n}개 파일`, 'ok');
    } catch (e) {
      toast('ZIP을 읽지 못했습니다: ' + e.message);
    }
  });
  input.click();
}

// ---------------------------------------------------------------- menus

const MENUS = {
  file: [
    { label: 'New', sub: [
      { label: 'Java Project', action: () => newProjectDialog() },
      { label: 'Class', action: () => newFileDialog('HelloJava', 'class') },
      { label: 'JSP File', action: () => newFileDialog(state.webProject, 'jsp') },
      { label: 'SQL File', action: () => newFileDialog('StudentDB', 'sql') }
    ] },
    { label: 'Open File...', action: () => quickOpen() },
    { sep: true },
    { label: 'Save', accel: 'Ctrl+S', action: () => saveActive() },
    { label: 'Save All', accel: 'Ctrl+Shift+S', action: () => { saveActive(); toast('모든 편집기를 저장했습니다.'); } },
    { sep: true },
    { label: 'Load Example Project...', action: examplesDialog },
    { label: 'Import Workspace ZIP...', action: () => importZip() },
    { label: 'Export Workspace ZIP...', action: () => exportZip() },
    { sep: true },
    { label: 'Restart Workspace (reset samples)', action: () => { if (confirm('샘플 워크스페이스로 되돌릴까요?')) { state.ws.reset(); reloadUi(); } } },
    { label: 'Exit', action: () => toast('브라우저 탭을 닫으면 됩니다.') }
  ],
  edit: [
    { label: 'Undo', accel: 'Ctrl+Z', action: () => document.execCommand('undo') },
    { label: 'Redo', accel: 'Ctrl+Y', action: () => document.execCommand('redo') },
    { sep: true },
    { label: 'Cut', action: () => document.execCommand('cut') },
    { label: 'Copy', action: () => document.execCommand('copy') },
    { label: 'Paste', action: () => toast('브라우저 보안 정책상 Ctrl+V를 사용하세요.') },
    { sep: true },
    { label: 'Find/Replace...', accel: 'Ctrl+F', action: () => { const rec = state.editors.get(state.activePath); if (rec) rec.editor.openFind(); } },
    { label: 'Select All', accel: 'Ctrl+A', action: () => { const rec = state.editors.get(state.activePath); if (rec) { rec.editor.focus(); rec.editor.ta.select(); } } }
  ],
  source: [
    { label: 'Toggle Comment', accel: 'Ctrl+/', action: () => toggleComment() },
    { label: 'Format', accel: 'Ctrl+Shift+F', action: () => toast('포맷은 저장 시 자동으로 유지됩니다.') },
    { label: 'Content Assist', accel: 'Ctrl+Space', action: () => { const rec = state.editors.get(state.activePath); if (rec) rec.editor.openComplete(); } }
  ],
  navigate: [
    { label: 'Go to Line...', accel: 'Ctrl+L', action: () => goToLine() },
    { label: 'Next Problem', accel: 'Ctrl+.', action: () => jumpProblem(1) },
    { label: 'Previous Problem', accel: 'Ctrl+,', action: () => jumpProblem(-1) },
    { sep: true },
    { label: 'Show in Package Explorer', action: () => { renderExplorerBody(); setStatus('Package Explorer에서 선택했습니다.'); } },
    { label: 'Open SQL Scrapbook', action: () => openScrapbook() }
  ],
  search: [
    { label: 'Quick Search...', accel: 'Ctrl+3', action: () => $('#quick-search-input').focus() },
    { label: 'Find in Files', action: () => { const q = prompt('검색어'); if (q) findInFiles(q); } }
  ],
  project: [
    { label: 'Build All', accel: 'Ctrl+B', action: () => buildAll() },
    { label: 'Clean...', action: () => { state.problems = []; setProblems([]); toast('Problems 뷰를 비웠습니다.'); } },
    { sep: true },
    { label: 'Propspective: Java', action: () => setPerspective('java') },
    { label: 'Perspective: Java EE', action: () => setPerspective('jee') },
    { label: 'Perspective: Database Development', action: () => setPerspective('db') }
  ],
  run: [
    { label: 'Run', accel: 'Ctrl+F11', action: () => runActive() },
    { label: 'Run in Virtual Desktop', action: () => {
      if (state.activePath && /\.java$/i.test(state.activePath)) runFile(state.activePath, { desktop: true });
      else toast('실행할 Java 파일을 먼저 여세요.');
    } },
    { label: 'Swing Desktop Demo', action: runDesktopDemo },
    { label: 'Christmas Tree Demo', action: runChristmasDemo },
    { label: 'Run on Server', accel: 'Ctrl+Shift+F11', action: () => runActiveWeb() },
    { sep: true },
    { label: 'Start Tomcat v8.5 Server', action: () => startServer() },
    { label: 'Stop Tomcat v8.5 Server', action: () => stopServer() },
    { label: 'Publish Web Application', action: () => publish() },
    { sep: true },
    { label: 'Reset Student Database', action: () => resetDatabase() },
    { label: 'Run History', action: () => showRunHistory() }
  ],
  window: [
    { label: 'Show View: Problems', action: () => setBottomView('problems') },
    { label: 'Show View: Console', action: () => setBottomView('console') },
    { label: 'Show View: Servers', action: () => { setBottomView('servers'); showMobilePane('tools'); } },
    { label: 'Show View: SQL Results', action: () => setBottomView('sqlresults') },
    { label: 'Show View: Virtual Desktop', action: showDesktopPage },
    { label: 'Show View: Web Browser', action: () => { setBottomView('browser'); showMobilePane('tools'); } },
    { sep: true },
    { label: 'Theme: Eclipse Classic Light', action: () => applyTheme(false) },
    { label: 'Theme: Eclipse Dark', action: () => applyTheme(true) },
    { sep: true },
    { label: 'Reset Perspective', action: () => setPerspective(state.perspective) },
    { label: 'Preferences', action: () => openPreferences() }
  ],
  help: [
    { label: 'Welcome', action: () => { closeActive(); showWelcome(); } },
    { label: 'About PlayTheClipse', action: () => showAbout() },
    { label: 'Keyboard Shortcuts', action: () => showShortcuts() },
    { label: 'Third Party Notices', action: () => showNotices() }
  ]
};

function bindMenus() {
  let current = null;
  const popup = $('#menu-popup');
  const hide = () => {
    popup.hidden = true;
    document.querySelectorAll('.menu-root.open').forEach(x => x.classList.remove('open'));
    current = null;
  };
  document.querySelectorAll('.menu-root').forEach(root => {
    if (root.id === 'theme-toggle') {
      root.addEventListener('click', () => applyTheme(!document.body.classList.contains('theme-dark')));
      return;
    }
    root.addEventListener('click', (e) => {
      e.stopPropagation();
      const key = root.dataset.menu;
      if (current === key) { hide(); return; }
      hide();
      current = key;
      root.classList.add('open');
      buildMenu(popup, MENUS[key] || [], hide);
      const r = root.getBoundingClientRect();
      popup.style.left = r.left + 'px';
      popup.style.top = r.bottom + 'px';
      popup.hidden = false;
    });
  });
  document.addEventListener('click', e => {
    hide();
    if (!e.target.closest('#context-menu, .mobile-row-actions')) $('#context-menu').hidden = true;
  });
  document.addEventListener('contextmenu', (e) => {
    if (!e.target.closest('.tree-row')) $('#context-menu').hidden = true;
  });
}

function buildMenu(popup, items, hide, parent = null) {
  popup.innerHTML = '';
  if (parent) {
    popup.appendChild(el('button', {
      type: 'button', class: 'menu-entry mobile-menu-back', text: '‹ 상위 메뉴', onclick: e => {
        e.stopPropagation();
        buildMenu(popup, parent, hide);
      }
    }));
  }
  for (const it of items) {
    if (it.sep) { popup.appendChild(el('div', { class: 'menu-sep' })); continue; }
    const row = el('div', { class: 'menu-entry' + (it.sub ? ' has-sub' : '') });
    row.appendChild(el('span', { text: it.label }));
    if (it.accel) row.appendChild(el('span', { class: 'accel', text: it.accel }));
    if (it.sub) {
      row.appendChild(el('span', { class: 'accel', text: '▸' }));
      let child = null;
      row.addEventListener('click', e => {
        if (!isMobileLayout()) return;
        e.stopPropagation();
        buildMenu(popup, it.sub, hide, items);
      });
      row.addEventListener('mouseenter', () => {
        if (isMobileLayout()) return;
        document.querySelectorAll('.menu-popup .sub').forEach(x => x.remove());
        child = el('div', { class: 'menu-popup sub' });
        buildMenu(child, it.sub, hide);
        const r = row.getBoundingClientRect();
        child.style.left = (r.right - 4) + 'px';
        child.style.top = (r.top - 4) + 'px';
        child.style.position = 'fixed';
        document.body.appendChild(child);
      });
    } else {
      row.addEventListener('click', (e) => { e.stopPropagation(); hide(); it.action(); });
    }
    popup.appendChild(row);
  }
}

// ---------------------------------------------------------------- commands

async function buildAll() {
  for (const p of state.ws.projects()) {
    if (p.files.some(f => f.path.endsWith('.java'))) await buildProject(p);
  }
}

function runActive() {
  if (state.activePath && state.activePath !== 'Scrapbook/SQL Scrapbook.scrapbook') return runFile(state.activePath);
  const proj = state.ws.projects().find(p => p.files.some(f => /static\s+void\s+main\s*\(/.test(f.text)));
  if (proj) return runProject(proj);
  toast('실행할 Java 파일을 선택하세요.');
}

function runActiveWeb() {
  if (state.activePath && /\.(jsp|html?|java)$/.test(state.activePath) && state.ws.find(state.activePath)?.kind === 'web') return runWebFile(state.activePath);
  return runWebFile();
}

function openPreferences() {
  const wrap = el('div');
  wrap.innerHTML = `
    <p style="margin-top:0">Eclipse 워크벤치 환경 설정 (이 브라우저 세션에만 적용)</p>
    <label>Theme</label>
    <select id="pref-theme">
      <option value="light">Eclipse Classic Light</option>
      <option value="dark">Eclipse Dark</option>
    </select>
    <label>Editor font size</label>
    <select id="pref-font">
      <option value="11">11 px</option>
      <option value="12" selected>12 px</option>
      <option value="13">13 px</option>
      <option value="14">14 px</option>
    </select>
    <label>Auto activate completion</label>
    <select id="pref-auto"><option value="off">Off (Ctrl+Space)</option><option value="on">On typing</option></select>
    <p class="hint">런타임: CheerpJ 4.3 Wasm JVM · ECJ 3.26.0 · Oracle 호환 DB · Tomcat 8.5 가상 서버</p>`;
  modal({
    title: 'Preferences', body: wrap,
    buttons: [
      { label: 'Cancel' },
      {
        label: 'Apply', primary: true, onClick: () => {
          const dark = wrap.querySelector('#pref-theme').value === 'dark';
          applyTheme(dark);
          const size = wrap.querySelector('#pref-font').value;
          document.documentElement.style.setProperty('--font-code', `Consolas, "D2Coding", "Courier New", monospace`);
          document.querySelectorAll('.ed-highlight, .ed-input, .ed-gutter').forEach(n => { n.style.fontSize = size + 'px'; });
          toast('설정을 적용했습니다.');
          return false;
        }
      }
    ]
  });
  wrap.querySelector('#pref-theme').value = document.body.classList.contains('theme-dark') ? 'dark' : 'light';
}

function showAbout() {
  const html = `
    <h1>PlayTheClipse</h1>
    <p><b>Version</b> 1.0.0 (browser workbench)</p>
    <p><b>Eclipse Platform experience</b> Eclipse IDE 화면 구성, 퍼스펙티브, 뷰, 편집기 동작을 브라우저에서 재현했습니다.<br>
    아이콘: eclipse.platform.images (EPL-2.0), PlayTheClipse 저장소가 eclipse-platform 공식 리포를 포크해 네트워크로 연결되어 있습니다.</p>
    <table class="form">
      <tr><td>Java runtime</td><td>CheerpJ 4.3 Wasm JVM (Java 8 class library)</td></tr>
      <tr><td>Compiler</td><td>Eclipse Compiler for Java 3.26.0 (실행 중 브라우저에서 .java 컴파일)</td></tr>
      <tr><td>Database</td><td>Oracle 문법 호환 클라이언트단 엔진 + JDBC 드라이버</td></tr>
      <tr><td>Web container</td><td>Tomcat 8.5 호환 가상 서버 (JSP 변환, 서블릿, 세션, 폼)</td></tr>
      <tr><td>Storage</td><td>브라우저 localStorage 및 CheerpJ /files 파일 시스템</td></tr>
    </table>
    <p class="hint">100% 클라이언트단 정적 웹. 서버는 존재하지 않으며 모든 실행은 사용자의 브라우저 안에서 일어납니다.</p>`;
  openPage('About PlayTheClipse', html, 'java_app');
}

function showShortcuts() {
  const rows = [
    ['Ctrl+S', '현재 편집기 저장'], ['Ctrl+Space', '코드 자동완성'], ['Ctrl+F', '찾기'],
    ['Ctrl+F11', 'Java 실행'], ['Ctrl+Shift+F11', '서버에서 실행'],
    ['Ctrl+Enter', 'SQL Scrapbook 실행'], ['Ctrl+3', '빠른 검색'], ['F5', '데이터베이스 새로 고침']
  ];
  const html = `<h1>Keyboard Shortcuts</h1><table class="form">${rows.map(r => `<tr><td>${r[0]}</td><td>${r[1]}</td></tr>`).join('')}</table>`;
  openPage('Keyboard Shortcuts', html, 'info_obj');
}

function showNotices() {
  const html = `<h1>Third Party Notices</h1>
  <ul>
    <li><b>Eclipse Platform icons</b>, from eclipse.platform.images, Eclipse Public License 2.0 (EPL-2.0). Source: https://github.com/eclipse-platform/eclipse.platform.images</li>
    <li><b>Eclipse Compiler for Java (ECJ) 3.26.0</b>, Eclipse Public License 2.0.</li>
    <li><b>CheerpJ 4.3</b>, Leaning Technologies, used under the CheerpJ free license for personal and evaluation use.</li>
    <li><b>Student database schema</b> inspired by the classic SCOTT schema used in Oracle courses (EMP, DEPT, SALGRADE), plus STUDENT, COURSE, ENROLL.</li>
  </ul>
  <p class="hint">자세한 라이선스 전문은 저장소의 NOTICE.md, LICENSE를 참고하세요.</p>`;
  openPage('Third Party Notices', html, 'info_obj');
}

function showRunHistory() {
  const rows = state.history.slice(-30).reverse();
  const html = `<h1>Run History</h1>${rows.length ? `<table class="form">${rows.map(r => `<tr><td>${r.at}</td><td>${r.what}</td><td>${r.ok ? '<span class="tag green">OK</span>' : '<span class="tag red">FAIL</span>'}</td></tr>`).join('')}</table>` : '<p>아직 실행 기록이 없습니다.</p>'}`;
  openPage('Run History', html, 'run_exc');
}

function goToLine() {
  promptText({
    title: 'Go to Line', label: 'Line number', value: '1',
    onOk: (v) => {
      const rec = state.editors.get(state.activePath);
      if (rec) rec.editor.setCursor(parseInt(v, 10) || 1, 1);
    }
  });
}

function jumpProblem(dir) {
  if (!state.problems.length) return toast('Problems 뷰가 비어 있습니다.');
  state._problemIndex = ((state._problemIndex || 0) + dir + state.problems.length) % state.problems.length;
  const p = state.problems[state._problemIndex];
  const path = normalizeDiagPath(p.file);
  openFileByPath(path);
  const rec = state.editors.get(path);
  if (rec) rec.editor.setCursor(p.line, 1);
}

function toggleComment() {
  const rec = state.editors.get(state.activePath);
  if (!rec) return;
  const ed = rec.editor;
  const start = ed.ta.selectionStart;
  const end = ed.ta.selectionEnd;
  const value = ed.ta.value;
  const lineStart = value.lastIndexOf('\n', start - 1) + 1;
  const lineEnd = value.indexOf('\n', end) < 0 ? value.length : value.indexOf('\n', end);
  const block = value.slice(lineStart, lineEnd);
  const commented = block.split('\n').every(l => l.trim() === '' || l.trim().startsWith('//'));
  const next = block.split('\n').map(l => commented ? l.replace(/^(\s*)\/\/ ?/, '$1') : l.replace(/^(\s*)/, '$1// ')).join('\n');
  ed.ta.value = value.slice(0, lineStart) + next + value.slice(lineEnd);
  ed.render();
  ed.onChange(ed.ta.value);
  ed.ta.setSelectionRange(lineStart, lineStart + next.length);
}

function findInFiles(q) {
  const hits = [];
  for (const f of state.ws.files()) {
    (f.text || '').split('\n').forEach((line, i) => {
      if (line.includes(q)) hits.push(`${f.project}/${f.path}:${i + 1}: ${line.trim()}`);
    });
  }
  logConsole(`검색 "${q}": ${hits.length}건\n` + hits.slice(0, 60).join('\n'), hits.length ? '' : 'meta');
  setBottomView('console');
}

function quickOpen() {
  const files = state.ws.files();
  const wrap = el('div');
  wrap.appendChild(el('label', { text: 'Open file' }));
  const input = el('input', { type: 'text', placeholder: '파일 이름 검색' });
  const list = el('div', { style: 'max-height:260px;overflow:auto;margin-top:8px' });
  wrap.appendChild(input);
  wrap.appendChild(list);
  const render = () => {
    list.innerHTML = '';
    const q = input.value.toLowerCase();
    files.filter(f => !q || (f.project + '/' + f.path).toLowerCase().includes(q)).slice(0, 40).forEach(f => {
      const row = el('div', { class: 'tree-row', style: 'padding:3px 6px;cursor:pointer' });
      row.appendChild(img(fileIcon(f.path)));
      row.appendChild(el('span', { class: 'label', text: f.project + '/' + f.path }));
      row.addEventListener('click', () => { $('#modal-layer').hidden = true; openFileByPath(f.project + '/' + f.path); });
      list.appendChild(row);
    });
  };
  input.addEventListener('input', render);
  render();
  modal({ title: 'Open File', body: wrap, buttons: [{ label: 'Cancel' }] });
}

// ------------------------------------------------------------- perspective

function setPerspective(id) {
  state.perspective = id;
  document.querySelectorAll('.persp-tab').forEach(t => t.classList.toggle('active', t.dataset.persp === id));
  document.querySelectorAll('.tb-persp').forEach(t => t.classList.toggle('active', t.dataset.persp === id));
  const names = { java: 'Java', jee: 'Java EE', db: 'Database Development' };
  $('#status-perspective').textContent = names[id];
  document.title = names[id] + ' - PlayTheClipse';
  buildExplorer();
  updateOutline();
  if (id === 'db') {
    setBottomView('sqlresults');
    $('#view-explorer').style.width = '280px';
    refreshDbInfo();
  } else if (id === 'jee') {
    setBottomView('servers');
    $('#view-explorer').style.width = '258px';
  } else {
    setBottomView('problems');
    $('#view-explorer').style.width = '258px';
  }
}

function buildBottomTabs() {
  const tabs = [
    { id: 'problems', label: 'Problems', icon: 'error_obj' },
    { id: 'console', label: 'Console', icon: 'file_obj' },
    { id: 'servers', label: 'Servers', icon: 'java_app' },
    { id: 'sqlresults', label: 'SQL Results', icon: 'jsbook_obj' },
    { id: 'browser', label: 'Web Browser', icon: 'link_to_editor' }
  ];
  const strip = $('#bottom-tabs');
  const area = $('#bottom-area');
  strip.innerHTML = '';
  area.innerHTML = '';
  for (const t of tabs) {
    const tab = el('div', { class: 'b-tab' + (t.id === state.bottomView ? ' active' : ''), 'data-view': t.id });
    tab.appendChild(img(t.icon));
    tab.appendChild(el('span', { text: t.label }));
    if (t.id === 'problems') tab.appendChild(el('span', { class: 'badge none', text: '0' }));
    tab.addEventListener('click', () => setBottomView(t.id));
    strip.appendChild(tab);
    const view = el('div', { class: 'b-view' + (t.id === state.bottomView ? ' active' : ''), 'data-view': t.id });
    const tools = el('div', { class: 'b-view-toolbar' });
    if (t.id === 'console') {
      tools.appendChild(el('button', { title: 'Clear Console', html: `<img src="${icon('clear.png')}">${''}`, onclick: clearConsole }));
      tools.appendChild(el('button', { title: 'Copy', text: '⧉', onclick: () => { navigator.clipboard.writeText(state.console.map(c => c.line).join('\n')); toast('콘솔 내용을 복사했습니다.'); } }));
      tools.appendChild(el('span', { class: 'spacer' }));
      tools.appendChild(el('span', { style: 'color:var(--text-dim)', text: 'PlayTheClipse Console' }));
    } else if (t.id === 'servers') {
      const b1 = el('button', { title: 'Start', html: `<span style="color:#1b7f37">▶</span>`, onclick: () => startServer() });
      const b2 = el('button', { title: 'Stop', html: `<span style="color:#b3261e">■</span>`, onclick: () => stopServer() });
      const b3 = el('button', { title: 'Restart', html: '⟳', onclick: () => restartServer() });
      const b4 = el('button', { title: 'Publish', html: '⤒', onclick: () => publish() });
      tools.append(b1, b2, b3, b4);
      tools.appendChild(el('span', { class: 'spacer' }));
      tools.appendChild(el('span', { style: 'color:var(--text-dim)', text: 'Tomcat v8.5 at localhost' }));
    } else if (t.id === 'sqlresults') {
      tools.appendChild(el('button', { title: 'Re-run', html: `<img src="${icon('run_exc.png')}">`, onclick: () => { const s = state.editors.get('Scrapbook/SQL Scrapbook.scrapbook'); if (s) runSql(s.editor.getText()).then(() => renderSqlResults()); } }));
      tools.appendChild(el('button', { title: 'Clear', html: `<img src="${icon('clear.png')}">`, onclick: () => { state.sqlResults = null; renderSqlResults(); } }));
      tools.appendChild(el('button', { title: 'Open SQL Scrapbook', 'aria-label': 'Open SQL Scrapbook', text: 'SQL', onclick: () => openScrapbook() }));
      tools.appendChild(el('span', { class: 'spacer' }));
      tools.appendChild(el('span', { style: 'color:var(--text-dim)', text: 'StudentDB · Oracle 11g XE' }));
    } else if (t.id === 'problems') {
      tools.appendChild(el('button', { title: 'Delete All', html: `<img src="${icon('delete_edit.png')}">`, onclick: () => setProblems([]) }));
      tools.appendChild(el('span', { class: 'spacer' }));
    } else if (t.id === 'browser') {
      tools.appendChild(el('span', { style: 'color:var(--text-dim)', text: 'http://localhost:8080/app/ (Tomcat 8.5 virtual host)' }));
    }
    view.appendChild(tools);
    const body = el('div', { class: 'b-view-body' });
    view.appendChild(body);
    area.appendChild(view);
  }
  renderProblems();
  renderConsole();
  renderServers();
  renderSqlResults();
  renderWebPreview();
}

function setBottomView(id) {
  if (id === 'console' || id === 'problems' || id === 'sqlresults') showMobilePane('tools');
  state.bottomView = id;
  document.querySelectorAll('.b-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.view === id);
    if (t.dataset.view === id) t.classList.remove('flash');
  });
  document.querySelectorAll('.b-view').forEach(v => v.classList.toggle('active', v.dataset.view === id));
  if (id === 'problems') renderProblems();
  if (id === 'console') renderConsole();
  if (id === 'servers') renderServers();
  if (id === 'sqlresults') renderSqlResults();
  if (id === 'browser') renderWebPreview();
}

// ---------------------------------------------------------------- layout

function setupSashes() {
  const workbench = $('#workbench');
  const drag = (handle, onMove) => {
    handle.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const move = (ev) => onMove(ev);
      const up = () => { window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); document.body.style.cursor = ''; };
      window.addEventListener('mousemove', move);
      window.addEventListener('mouseup', up);
      document.body.style.cursor = handle.classList.contains('vertical') ? 'col-resize' : 'row-resize';
    });
  };
  drag(document.querySelector('[data-sash=left]'), (ev) => {
    const w = Math.min(480, Math.max(160, ev.clientX - 8));
    $('#view-explorer').style.width = w + 'px';
  });
  drag(document.querySelector('[data-sash=right]'), (ev) => {
    const w = Math.min(420, Math.max(150, window.innerWidth - ev.clientX - 8));
    $('#view-outline').style.width = w + 'px';
  });
  drag(document.querySelector('[data-sash=bottom]'), (ev) => {
    const h = Math.min(window.innerHeight - 220, Math.max(80, window.innerHeight - ev.clientY - 30));
    $('#bottom-panel').style.height = h + 'px';
  });
}

function bindKeys() {
  window.addEventListener('keydown', (e) => {
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && e.key === 's') { e.preventDefault(); saveActive(); }
    if (ctrl && e.key === 'F11') { e.preventDefault(); e.shiftKey ? runActiveWeb() : runActive(); }
    if (ctrl && e.key === '3') { e.preventDefault(); $('#quick-search-input').focus(); }
    if (e.key === 'F5') { e.preventDefault(); refreshDbInfo(true); }
  });
  $('#quick-search-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const q = e.target.value.trim();
      if (q) findInFiles(q);
    }
  });
}

function bindCommands() {
  document.querySelectorAll('[data-cmd]').forEach(btn => {
    btn.addEventListener('click', () => {
      const cmd = btn.dataset.cmd;
      if (cmd === 'new-project') newProjectDialog();
      if (cmd === 'save') saveActive();
      if (cmd === 'print') window.print();
      if (cmd === 'build') buildAll();
      if (cmd === 'run') runActive();
      if (cmd === 'run-web') runActiveWeb();
      if (cmd === 'search') { $('#quick-search-input').focus(); }
      if (cmd === 'reset-layout') setPerspective(state.perspective);
      if (cmd === 'run-server') state.server.running ? stopServer() : startServer();
      if (cmd === 'open-perspective') showContext({ clientX: 300, clientY: 90 }, [
        { label: 'Java', action: () => setPerspective('java') },
        { label: 'Java EE', action: () => setPerspective('jee') },
        { label: 'Database Development', action: () => setPerspective('db') }
      ]);
    });
  });
  document.querySelectorAll('.persp-tab').forEach(t => t.addEventListener('click', () => setPerspective(t.dataset.persp)));
  document.querySelectorAll('.tb-persp').forEach(t => t.addEventListener('click', () => setPerspective(t.dataset.persp)));
}

// ---------------------------------------------------------------- boot

function closeActive() {
  if (state.activePage) closePage();
}

function reloadUi() {
  stopDesktop();
  closePage();
  for (const path of Array.from(state.editors.keys())) closeEditor(path);
  buildExplorer();
  updateOutline();
  showWelcome();
  renderExplorerBody();
}

async function boot() {
  state.host = new Host(logConsole);
  const theme = localStorage.getItem('playtheclipse.theme');
  if (theme === 'dark') applyTheme(true);
  if (!localStorage.getItem('playtheclipse.visited')) {
    localStorage.setItem('playtheclipse.visited', '1');
  }
  for (const project of state.ws.projects()) state.expanded.add('p:' + project.name);
  buildExplorer();
  buildBottomTabs();
  updateOutline();
  bindMenus();
  bindCommands();
  bindKeys();
  setupSashes();
  bindMobileLayout();
  setPerspective('java');
  showWelcome();
  showMobilePane('files');

  const splash = $('#splash');
  const fill = splash.querySelector('.splash-bar-fill');
  const status = splash.querySelector('.splash-status');
  const steps = [
    ['Eclipse 워크벤치를 준비하는 중입니다...', 30],
    ['Package Explorer와 퍼스펙티브를 구성하는 중입니다...', 55],
    ['편집기, 컴파일러, 데이터베이스 엔진을 연결하는 중입니다...', 82],
    ['준비 완료', 100]
  ];
  for (const [text, pct] of steps) {
    status.textContent = text;
    fill.style.width = pct + '%';
    await new Promise(r => setTimeout(r, 180));
  }
  $('#shell').hidden = false;
  splash.classList.add('gone');
  logConsole('PlayTheClipse 1.0.0 시작', 'meta');
  logConsole('워크스페이스: ' + state.ws.projects().map(p => p.name).join(', '), 'meta');
  logConsole('Java 파일을 열고 Ctrl+F11을 누르면 브라우저 Wasm JVM이 컴파일하고 실행합니다.', 'meta');
  setStatus('PlayTheClipse 준비 완료. Package Explorer에서 프로젝트를 선택하세요.');
  window.__ptc = {
    state, openFileByPath, runFile, runWebFile, runProject, setPerspective, setBottomView,
    openScrapbook, runSql, navigateWeb, startServer, stopServer, buildWebProject, buildProject,
    refreshDbInfo, resetDatabase, openPage, showAbout, applyTheme, logConsole
  };
  window.__ptcReady = true;
}

boot().catch((e) => {
  console.error(e);
  document.body.innerHTML = '<pre style="padding:20px;color:#b00">' + (e && e.stack ? e.stack : e) + '</pre>';
});
