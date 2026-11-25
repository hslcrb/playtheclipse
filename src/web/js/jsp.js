// JSP to Java servlet translation, in the same spirit as Jasper: template text
// becomes out.write calls, scriptlets become Java statements, expressions become
// out.print calls, all in source order. The generated servlet runs on the
// browser Tomcat runtime and is compiled with ECJ.

const escapeJava = (s) => s
  .replace(/\\/g, '\\\\')
  .replace(/"/g, '\\"')
  .replace(/\r/g, '')
  .replace(/\n/g, '\\n')
  .replace(/\t/g, '\\t');

export function jspClassName(path) {
  const rel = path.replace(/^(?:WebContent|src\/main\/webapp)\//, '');
  const base = (rel || 'page.jsp').replace(/\.jsp$/i, '');
  if (/^[A-Za-z0-9_]+$/.test(base)) return '_jsp_' + base;
  // Keep nested index.jsp files and non-ASCII names distinct.
  return '_ptc_path_' + Array.from(base, c => c.codePointAt(0).toString(16)).join('_');
}

export function translateJsp(source, path) {
  const className = jspClassName(path);
  const imports = new Set();
  let contentType = 'text/html; charset=UTF-8';
  let declarations = '';
  const segments = [];
  let text = '';
  let i = 0;
  const n = source.length;

  const flushText = () => {
    if (text.length) {
      segments.push({ type: 'text', value: text });
      text = '';
    }
  };

  while (i < n) {
    const javaStart = source.indexOf('<%', i);
    const actionStart = source.indexOf('<jsp:include', i);
    const lt = actionStart >= 0 && (javaStart < 0 || actionStart < javaStart) ? actionStart : javaStart;
    if (lt < 0) {
      text += source.slice(i);
      break;
    }
    text += source.slice(i, lt);
    if (lt === actionStart) {
      const action = /^<jsp:include\s+page\s*=\s*(?:"((?:<%=[\s\S]*?%>|[^"<>])*)"|'((?:<%=[\s\S]*?%>|[^'<>])*)')(?:\s+flush\s*=\s*["'](?:true|false)["'])?\s*(?:\/>|>\s*<\/jsp:include\s*>)/.exec(source.slice(lt));
      if (!action) throw new Error('지원하지 않는 jsp:include 문법: ' + path);
      const target = action[1] ?? action[2];
      const expression = /^<%=([\s\S]+)%>$/.exec(target);
      flushText();
      segments.push({ type: 'include', value: expression ? 'String.valueOf(' + expression[1].trim() + ')' : '"' + escapeJava(target) + '"' });
      i = lt + action[0].length;
      continue;
    }
    if (source.startsWith('<%--', lt)) {
      const end = source.indexOf('--%>', lt + 4);
      i = end < 0 ? n : end + 4;
      continue;
    }
    if (source.startsWith('<%@', lt)) {
      const end = source.indexOf('%>', lt);
      const body = source.slice(lt + 3, end < 0 ? n : end).trim();
      const attrs = {};
      body.replace(/([a-zA-Z]+)\s*=\s*"([^"]*)"/g, (m, k, v) => { attrs[k.toLowerCase()] = v; return m; });
      if (attrs.import) attrs.import.split(',').forEach(im => imports.add(im.trim()));
      if (attrs.contenttype) contentType = attrs.contenttype;
      i = end < 0 ? n : end + 2;
      continue;
    }
    if (source.startsWith('<%=', lt)) {
      const end = source.indexOf('%>', lt);
      const body = source.slice(lt + 3, end < 0 ? n : end);
      flushText();
      segments.push({ type: 'expr', value: body.trim() });
      i = end < 0 ? n : end + 2;
      continue;
    }
    if (source.startsWith('<%!', lt)) {
      const end = source.indexOf('%>', lt);
      declarations += source.slice(lt + 3, end < 0 ? n : end) + '\n';
      i = end < 0 ? n : end + 2;
      continue;
    }
    if (source[lt + 1] === '%') {
      const end = source.indexOf('%>', lt);
      flushText();
      segments.push({ type: 'code', value: source.slice(lt + 2, end < 0 ? n : end) });
      i = end < 0 ? n : end + 2;
      continue;
    }
    text += source.slice(lt, lt + 1);
    i = lt + 1;
  }
  flushText();

  let out = 'package jsp;\n\n';
  const all = new Set(['java.io.*', 'java.util.*', 'java.sql.*', ...imports]);
  all.forEach(im => { out += `import ${im};\n`; });
  out += 'import javax.servlet.*;\nimport javax.servlet.http.*;\n\n';
  out += `public class ${className} extends ptc.web.JspServlet {\n`;
  if (declarations.trim()) out += declarations + '\n';
  out += '    protected void _jspService(HttpServletRequest request, HttpServletResponse response) throws ServletException, IOException {\n';
  out += `        response.setContentType("${contentType.replace(/"/g, '\\"')}");\n`;
  out += '        javax.servlet.jsp.JspWriter out = ((ptc.web.WebResponse) response).getJspWriter();\n';
  out += '        HttpSession session = request.getSession();\n';
  out += '        ServletContext application = ((ptc.web.WebRequest) request).getServletContext();\n';
  out += '        try {\n';
  for (const seg of segments) {
    if (seg.type === 'text') {
      out += `            out.write("${escapeJava(seg.value)}");\n`;
    } else if (seg.type === 'include') {
      out += `            ((ptc.web.WebRequest) request).includeJsp("${escapeJava(path.replace(/^(?:WebContent|src\/main\/webapp)\//, ''))}", ${seg.value}, response);\n`;
    } else if (seg.type === 'expr') {
      out += `            out.print( ${seg.value} );\n`;
    } else {
      out += '            ' + seg.value.replace(/\n/g, '\n            ') + '\n';
    }
  }
  out += '        } catch (Throwable _jspxThrowable) {\n';
  out += '            if (_jspxThrowable instanceof ServletException) throw (ServletException) _jspxThrowable;\n';
  out += '            if (_jspxThrowable instanceof IOException) throw (IOException) _jspxThrowable;\n';
  out += '            throw new ServletException(_jspxThrowable);\n';
  out += '        }\n';
  out += '    }\n}\n';
  return { className: 'jsp.' + className, source: out };
}
