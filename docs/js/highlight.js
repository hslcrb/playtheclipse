// Syntax highlighting for the PlayTheClipse editors.
// Tokenizers return HTML with spans; no external library is used.

const escapeHtml = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const JAVA_KEYWORDS = new Set(('abstract assert boolean break byte case catch char class const continue default do double else enum ' +
  'extends final finally float for goto if implements import instanceof int interface long native new package private protected ' +
  'public return short static strictfp super switch synchronized this throw throws transient try void volatile while true false null ' +
  'var record yield sealed permits').split(' '));

const SQL_KEYWORDS = new Set(('select from where and or not null is in like between order by group having join inner left right outer ' +
  'on as distinct union all insert into values update set delete create table drop alter add modify truncate primary key foreign ' +
  'references unique constraint default check sequence start with increment minvalue maxvalue cache nocycle cycle commit rollback ' +
  'desc describe asc count sum avg min max nvl nvl2 decode coalesce to_char to_date to_number sysdate systimestamp rownum dual ' +
  'varchar2 number date char clob integer sequence nextval currval user exists case when then else end using view index').split(' '));

const SQL_FUNCS = new Set(('count sum avg min max nvl nvl2 decode coalesce to_char to_date to_number sysdate systimestamp rownum ' +
  'round trunc mod abs ceil floor power sqrt sign upper lower initcap length substr instr trim ltrim rtrim lpad rpad replace concat ' +
  'greatest least listagg').split(' '));

function tokenizeCode(code, lang) {
  const out = [];
  let i = 0;
  const n = code.length;
  const isJava = lang === 'java';
  const isSql = lang === 'sql';
  const push = (cls, text) => out.push(cls ? `<span class="tk-${cls}">${escapeHtml(text)}</span>` : escapeHtml(text));

  while (i < n) {
    const c = code[i];
    // comments
    if (c === '/' && code[i + 1] === '/') {
      let j = code.indexOf('\n', i);
      if (j < 0) j = n;
      push('comment', code.slice(i, j));
      i = j;
      continue;
    }
    if (c === '/' && code[i + 1] === '*') {
      let j = code.indexOf('*/', i + 2);
      j = j < 0 ? n : j + 2;
      push('comment', code.slice(i, j));
      i = j;
      continue;
    }
    if (isSql && c === '-' && code[i + 1] === '-') {
      let j = code.indexOf('\n', i);
      if (j < 0) j = n;
      push('comment', code.slice(i, j));
      i = j;
      continue;
    }
    // strings
    if (c === '"' || c === "'") {
      const quote = c;
      let j = i + 1;
      while (j < n) {
        if (code[j] === '\\') { j += 2; continue; }
        if (code[j] === quote) { j++; break; }
        if (code[j] === '\n' && quote === '"') break;
        j++;
      }
      push('string', code.slice(i, j));
      i = j;
      continue;
    }
    // numbers
    if (/[0-9]/.test(c) && !/[a-zA-Z_$]/.test(code[i - 1] || '')) {
      let j = i;
      while (j < n && /[0-9a-fA-FxX._]/.test(code[j])) j++;
      push('number', code.slice(i, j));
      i = j;
      continue;
    }
    // identifiers / keywords
    if (/[A-Za-z_$]/.test(c)) {
      let j = i;
      while (j < n && /[A-Za-z0-9_$]/.test(code[j])) j++;
      const word = code.slice(i, j);
      const lower = word.toLowerCase();
      if (isJava) {
        if (JAVA_KEYWORDS.has(word)) push('keyword', word);
        else if (/^[A-Z]/.test(word)) push('type', word);
        else if (code[j] === '(') push('method', word);
        else if (word === 'String' || word === 'System' || word === 'Math') push('type', word);
        else push('', word);
      } else if (isSql) {
        if (SQL_KEYWORDS.has(lower)) {
          push(lower === 'select' || lower === 'from' || lower === 'where' || lower === 'insert' || lower === 'update' || lower === 'delete' || lower === 'create' ? 'keyword-strong' : 'keyword', word);
        } else if (SQL_FUNCS.has(lower) && code[j] === '(') push('func', word);
        else push('', word);
      } else {
        push('', word);
      }
      i = j;
      continue;
    }
    if (c === '@' && isJava) {
      let j = i + 1;
      while (j < n && /[A-Za-z0-9_]/.test(code[j])) j++;
      push('annotation', code.slice(i, j));
      i = j;
      continue;
    }
    push('', c);
    i++;
  }
  return out.join('');
}

// JSP: split into directives, scriptlets, expressions and template text.
function highlightJsp(code) {
  let out = '';
  let i = 0;
  const n = code.length;
  while (i < n) {
    const lt = code.indexOf('<%', i);
    if (lt < 0) {
      out += highlightHtml(code.slice(i));
      break;
    }
    out += highlightHtml(code.slice(i, lt));
    let end;
    let kind;
    if (code.startsWith('<%--', lt)) {
      end = code.indexOf('--%>', lt + 4);
      end = end < 0 ? n : end + 4;
      out += `<span class="tk-comment">${escapeHtml(code.slice(lt, end))}</span>`;
      i = end;
      continue;
    }
    if (code.startsWith('<%@', lt)) {
      end = code.indexOf('%>', lt);
      end = end < 0 ? n : end + 2;
      out += `<span class="tk-directive">${escapeHtml(code.slice(lt, end))}</span>`;
      i = end;
      continue;
    }
    if (code.startsWith('<%=', lt)) {
      end = code.indexOf('%>', lt);
      end = end < 0 ? n : end + 2;
      out += `<span class="tk-directive">&lt;%=</span>` + tokenizeCode(code.slice(lt + 3, end - 2), 'java') + `<span class="tk-directive">%&gt;</span>`;
      i = end;
      continue;
    }
    end = code.indexOf('%>', lt);
    end = end < 0 ? n : end + 2;
    out += `<span class="tk-directive">&lt;%</span>` + tokenizeCode(code.slice(lt + 2, end - 2), 'java') + `<span class="tk-directive">%&gt;</span>`;
    i = end;
  }
  return out;
}

function highlightHtml(code) {
  // tags and attributes get colours, text stays plain
  let out = '';
  let i = 0;
  const n = code.length;
  while (i < n) {
    if (code[i] === '<') {
      const close = code.indexOf('>', i);
      const end = close < 0 ? n : close + 1;
      const tag = code.slice(i, end);
      out += tag.replace(/(<\/?)([A-Za-z0-9-]+)|([A-Za-z-]+)=("[^"]*"|'[^']*')/g, (m, p1, name, attr, val) => {
        if (name) return `<span class="tk-comment">${escapeHtml(p1)}</span><span class="tk-type">${escapeHtml(name)}</span>`;
        return `<span class="tk-annotation">${escapeHtml(attr)}</span>=<span class="tk-string">${escapeHtml(val)}</span>`;
      });
      i = end;
      continue;
    }
    let j = code.indexOf('<', i);
    if (j < 0) j = n;
    out += escapeHtml(code.slice(i, j));
    i = j;
  }
  return out;
}

export function highlight(code, language) {
  switch (language) {
    case 'java': return tokenizeCode(code, 'java');
    case 'sql': return tokenizeCode(code, 'sql');
    case 'jsp': return highlightJsp(code);
    case 'html': case 'xml': return highlightHtml(code);
    default: return escapeHtml(code);
  }
}

export function languageOf(path) {
  const ext = (path.split('.').pop() || '').toLowerCase();
  if (ext === 'java') return 'java';
  if (ext === 'sql') return 'sql';
  if (ext === 'jsp') return 'jsp';
  if (ext === 'html' || ext === 'htm') return 'html';
  if (ext === 'xml') return 'xml';
  if (ext === 'css') return 'css';
  return 'text';
}

export const JAVA_COMPLETIONS = [
  'public', 'private', 'protected', 'static', 'final', 'void', 'class', 'interface', 'extends', 'implements',
  'new', 'return', 'if', 'else', 'for', 'while', 'do', 'switch', 'case', 'break', 'continue', 'try', 'catch',
  'finally', 'throws', 'throw', 'import', 'package', 'int', 'long', 'double', 'boolean', 'char', 'String',
  'System.out.println', 'System.out.print', 'System.out.printf', 'System.err.println', 'StringBuilder',
  'ArrayList', 'HashMap', 'List', 'Map', 'Scanner', 'Math.max', 'Math.min', 'Math.abs',
  'jdbc:oracle:thin:@localhost:1521:xe', 'Class.forName', 'DriverManager.getConnection',
  'Connection', 'Statement', 'PreparedStatement', 'ResultSet', 'SQLException',
  'HttpServlet', 'HttpServletRequest', 'HttpServletResponse', 'HttpSession', 'ServletException',
  'doGet', 'doPost', 'getParameter', 'getSession', 'setAttribute', 'getAttribute', 'sendRedirect',
  'response.setContentType', 'request.getParameter', 'out.println'
];

export const SQL_COMPLETIONS = [
  'SELECT', 'FROM', 'WHERE', 'ORDER BY', 'GROUP BY', 'HAVING', 'INSERT INTO', 'VALUES', 'UPDATE', 'SET', 'DELETE FROM',
  'CREATE TABLE', 'DROP TABLE', 'PRIMARY KEY', 'NOT NULL', 'VARCHAR2', 'NUMBER', 'DATE', 'COMMIT',
  'COUNT(*)', 'SUM(', 'AVG(', 'MAX(', 'MIN(', 'NVL(', 'DECODE(', 'TO_CHAR(', 'TO_DATE(', 'SYSDATE', 'ROWNUM', 'DUAL',
  'STUDENT', 'COURSE', 'ENROLL', 'EMP', 'DEPT', 'SALGRADE'
];
