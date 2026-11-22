// A small code editor that behaves like the Eclipse Java editor: line numbers,
// syntax colours, current line, problem markers, completion proposals and find.

import { highlight, languageOf, JAVA_COMPLETIONS, SQL_COMPLETIONS } from './highlight.js';

export class Editor {
  constructor(host, opts = {}) {
    this.host = host;
    this.path = opts.path || '';
    this.language = opts.language || languageOf(this.path);
    this.onChange = opts.onChange || (() => {});
    this.onSave = opts.onSave || (() => {});
    this.onCursor = opts.onCursor || (() => {});
    this.markers = [];
    this.dictionary = [];
    this.build();
    if (opts.text) this.setText(opts.text);
  }

  build() {
    this.host.innerHTML = `
      <div class="ed">
        <div class="ed-findbar" hidden>
          <span class="ed-find-label">Find:</span>
          <input class="ed-find-input" type="text" spellcheck="false">
          <span class="ed-find-info"></span>
          <button class="ed-find-next" title="Find Next">Next</button>
          <button class="ed-find-prev" title="Find Previous">Previous</button>
          <button class="ed-find-close" title="Close">✕</button>
        </div>
        <div class="ed-main">
          <div class="ed-gutter"><div class="ed-gutter-inner"></div><div class="ed-markers"></div></div>
          <div class="ed-body">
            <pre class="ed-highlight" aria-hidden="true"></pre>
            <textarea class="ed-input" spellcheck="false" wrap="off" autocomplete="off" autocapitalize="off"></textarea>
            <div class="ed-squiggles"><div class="ed-squiggles-inner"></div></div>
            <div class="ed-complete" hidden></div>
          </div>
        </div>
      </div>`;
    this.root = this.host.querySelector('.ed');
    this.gutter = this.host.querySelector('.ed-gutter-inner');
    this.markerLayer = this.host.querySelector('.ed-markers');
    this.squiggles = this.host.querySelector('.ed-squiggles-inner');
    this.pre = this.host.querySelector('.ed-highlight');
    this.ta = this.host.querySelector('.ed-input');
    this.complete = this.host.querySelector('.ed-complete');
    this.findBar = this.host.querySelector('.ed-findbar');
    this.findInput = this.host.querySelector('.ed-find-input');
    this.findInfo = this.host.querySelector('.ed-find-info');

    this.ta.addEventListener('input', () => {
      this.render();
      this.onChange(this.ta.value);
    });
    this.ta.addEventListener('scroll', () => this.syncScroll());
    this.ta.addEventListener('keydown', (e) => this.onKeyDown(e));
    this.ta.addEventListener('click', () => { this.closeComplete(); this.emitCursor(); });
    this.ta.addEventListener('keyup', (e) => { if (!['ArrowUp', 'ArrowDown', 'Enter', 'Escape'].includes(e.key)) this.emitCursor(); });
    this.host.querySelector('.ed-find-next').addEventListener('click', () => this.findNext());
    this.host.querySelector('.ed-find-prev').addEventListener('click', () => this.findPrev());
    this.host.querySelector('.ed-find-close').addEventListener('click', () => this.closeFind());
    this.findInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') { e.preventDefault(); e.shiftKey ? this.findPrev() : this.findNext(); }
      if (e.key === 'Escape') this.closeFind();
    });
    this.measure = document.createElement('span');
    this.measure.className = 'ed-measure';
    this.measure.textContent = '0000000000';
    this.host.appendChild(this.measure);
  }

  setLanguage(lang) {
    this.language = lang;
    this.render();
  }

  setText(text) {
    this.ta.value = text;
    this.render();
  }

  getText() {
    return this.ta.value;
  }

  focus() {
    this.ta.focus();
  }

  charWidth() {
    return this.measure.getBoundingClientRect().width / 10;
  }

  lineHeight() {
    const cs = getComputedStyle(this.ta);
    return parseFloat(cs.lineHeight) || 18;
  }

  render() {
    const text = this.ta.value;
    this.pre.innerHTML = highlight(text, this.language) + '\n';
    const lines = text.split('\n').length;
    let gut = '';
    for (let i = 1; i <= lines; i++) gut += i + '\n';
    this.gutter.textContent = gut;
    this.renderMarkers();
    this.syncScroll();
  }

  syncScroll() {
    const top = this.ta.scrollTop;
    const left = this.ta.scrollLeft;
    this.pre.style.transform = `translate(${-left}px, ${-top}px)`;
    this.gutter.style.transform = `translateY(${-top}px)`;
    this.markerLayer.style.transform = `translateY(${-top}px)`;
    if (this.squiggles) this.squiggles.style.transform = `translate(${-left}px, ${-top}px)`;
  }

  setMarkers(markers) {
    this.markers = markers || [];
    this.renderMarkers();
  }

  renderMarkers() {
    this.markerLayer.innerHTML = '';
    if (this.squiggles) this.squiggles.innerHTML = '';
    const lh = this.lineHeight();
    const cw = this.charWidth();
    for (const m of this.markers) {
      const line = Math.max(1, m.line || 1);
      const col = Math.max(0, Math.min(m.column || 0, 400));
      const width = Math.max(8, ((m.length || 6) * cw));
      if (this.squiggles) {
        const el = document.createElement('div');
        el.className = 'ed-marker ' + (m.severity === 'WARNING' ? 'warning' : 'error');
        el.style.top = `${(line - 1) * lh + lh - 3}px`;
        el.style.left = `${col * cw}px`;
        el.style.width = `${width}px`;
        el.title = m.message || '';
        this.squiggles.appendChild(el);
      }
      const icon = document.createElement('div');
      icon.className = 'ed-gutter-mark ' + (m.severity === 'WARNING' ? 'warning' : 'error');
      icon.style.top = `${(line - 1) * lh + 2}px`;
      icon.title = m.message || '';
      icon.textContent = m.severity === 'WARNING' ? '!' : '×';
      this.markerLayer.appendChild(icon);
    }
  }

  setCursor(line, column) {
    const text = this.ta.value;
    const lines = text.split('\n');
    let offset = 0;
    for (let i = 0; i < Math.min(line - 1, lines.length); i++) offset += lines[i].length + 1;
    offset += Math.min(column - 1, (lines[line - 1] || '').length);
    this.ta.focus();
    this.ta.setSelectionRange(offset, offset);
    const lh = this.lineHeight();
    this.ta.scrollTop = Math.max(0, (line - 3) * lh);
    this.syncScroll();
    this.emitCursor();
  }

  emitCursor() {
    const upto = this.ta.value.slice(0, this.ta.selectionStart);
    const line = upto.split('\n').length;
    const col = upto.length - upto.lastIndexOf('\n');
    this.onCursor({ line, column: col, length: this.ta.value.length });
  }

  onKeyDown(e) {
    if (!this.complete.hidden) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        this.moveComplete(e.key === 'ArrowDown' ? 1 : -1);
        return;
      }
      if (e.key === 'Enter' || e.key === 'Tab') {
        e.preventDefault();
        this.acceptComplete();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        this.closeComplete();
        return;
      }
    }
    if ((e.ctrlKey || e.metaKey) && e.key === ' ') {
      e.preventDefault();
      this.openComplete();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      this.onSave();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'f') {
      e.preventDefault();
      this.openFind();
      return;
    }
    if (e.key === 'Escape' && !this.findBar.hidden) {
      this.closeFind();
      return;
    }
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = this.ta.selectionStart;
      const end = this.ta.selectionEnd;
      const value = this.ta.value;
      this.ta.value = value.slice(0, start) + '    ' + value.slice(end);
      this.ta.setSelectionRange(start + 4, start + 4);
      this.render();
      this.onChange(this.ta.value);
      return;
    }
    if (e.key === 'Enter') {
      const start = this.ta.selectionStart;
      const value = this.ta.value;
      const lineStart = value.lastIndexOf('\n', start - 1) + 1;
      const line = value.slice(lineStart, start);
      const indentMatch = /^[ \t]*/.exec(line);
      let indent = indentMatch ? indentMatch[0] : '';
      if (/[{(]\s*$/.test(line)) indent += '    ';
      const prevChar = value[start - 1];
      const nextChar = value[start];
      const pairs = { '{': '}', '(': ')', '[': ']' };
      if (pairs[prevChar] && nextChar === pairs[prevChar]) {
        e.preventDefault();
        const insert = '\n' + indent + '\n' + indent.replace(/ {4}$/, '');
        this.ta.value = value.slice(0, start) + insert + value.slice(start);
        this.ta.setSelectionRange(start + 1 + indent.length, start + 1 + indent.length);
        this.render();
        this.onChange(this.ta.value);
        return;
      }
      if (indent.length) {
        e.preventDefault();
        this.ta.value = value.slice(0, start) + '\n' + indent + value.slice(this.ta.selectionEnd);
        this.ta.setSelectionRange(start + 1 + indent.length, start + 1 + indent.length);
        this.render();
        this.onChange(this.ta.value);
      }
    }
  }

  candidates() {
    if (this.language === 'sql') return SQL_COMPLETIONS;
    if (this.language === 'jsp' || this.language === 'html') return JAVA_COMPLETIONS.concat(['request', 'response', 'session', 'out']);
    return JAVA_COMPLETIONS;
  }

  openComplete() {
    const start = this.ta.selectionStart;
    const value = this.ta.value;
    const before = value.slice(Math.max(0, start - 40), start);
    const m = /([A-Za-z_$][A-Za-z0-9_$.]*)$/.exec(before);
    this.prefix = m ? m[1] : '';
    const extra = (this.dictionary || []).map(d => (typeof d === 'string' ? d : d.label));
    const pool = Array.from(new Set(this.candidates().concat(extra)));
    const lower = this.prefix.toLowerCase();
    const matches = pool.filter(w => w.toLowerCase().startsWith(lower)).slice(0, 40);
    if (!matches.length) { this.closeComplete(); return; }
    this.matches = matches;
    this.selected = 0;
    this.complete.innerHTML = matches.map((w, i) =>
      `<div class="ed-complete-item${i === 0 ? ' selected' : ''}"><span class="ci">◈</span>${w}</div>`).join('');
    const upto = value.slice(0, start);
    const line = upto.split('\n').length;
    const col = upto.length - upto.lastIndexOf('\n');
    const lh = this.lineHeight();
    const cw = this.charWidth();
    const left = col * cw - this.ta.scrollLeft;
    const top = line * lh - this.ta.scrollTop;
    this.complete.style.left = Math.max(4, Math.min(left, this.ta.clientWidth - 240)) + 'px';
    this.complete.style.top = (top + 2) + 'px';
    this.complete.hidden = false;
    this.complete.querySelectorAll('.ed-complete-item').forEach((el, i) => {
      el.addEventListener('mousedown', (ev) => { ev.preventDefault(); this.selected = i; this.acceptComplete(); });
    });
  }

  moveComplete(delta) {
    this.selected = (this.selected + delta + this.matches.length) % this.matches.length;
    this.complete.querySelectorAll('.ed-complete-item').forEach((el, i) => el.classList.toggle('selected', i === this.selected));
    const sel = this.complete.querySelector('.selected');
    if (sel) sel.scrollIntoView({ block: 'nearest' });
  }

  acceptComplete() {
    const word = this.matches[this.selected];
    if (!word) { this.closeComplete(); return; }
    const end = this.ta.selectionEnd;
    const start = end - this.prefix.length;
    const value = this.ta.value;
    this.ta.value = value.slice(0, start) + word + value.slice(end);
    const pos = start + word.length;
    this.ta.setSelectionRange(pos, pos);
    this.closeComplete();
    this.render();
    this.onChange(this.ta.value);
    this.ta.focus();
  }

  closeComplete() {
    this.complete.hidden = true;
  }

  openFind() {
    this.findBar.hidden = false;
    const sel = this.ta.value.slice(this.ta.selectionStart, this.ta.selectionEnd);
    if (sel && !sel.includes('\n')) this.findInput.value = sel;
    this.findInput.focus();
    this.findInput.select();
  }

  closeFind() {
    this.findBar.hidden = true;
    this.ta.focus();
  }

  findNext() { this.find(1); }
  findPrev() { this.find(-1); }

  find(dir) {
    const needle = this.findInput.value;
    if (!needle) return;
    const text = this.ta.value;
    let idx;
    if (dir > 0) {
      idx = text.indexOf(needle, this.ta.selectionEnd);
      if (idx < 0) idx = text.indexOf(needle);
    } else {
      idx = text.lastIndexOf(needle, Math.max(0, this.ta.selectionStart - 1));
      if (idx < 0) idx = text.lastIndexOf(needle);
    }
    if (idx < 0) {
      this.findInfo.textContent = 'Not found';
      return;
    }
    const total = text.split(needle).length - 1;
    const upto = text.slice(0, idx).split(needle).length;
    this.findInfo.textContent = `${upto} of ${total}`;
    this.ta.focus();
    this.ta.setSelectionRange(idx, idx + needle.length);
    const lh = this.lineHeight();
    const line = text.slice(0, idx).split('\n').length;
    this.ta.scrollTop = Math.max(0, (line - 4) * lh);
    this.syncScroll();
  }
}
