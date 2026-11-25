// The in browser workspace: projects, folders and files kept in localStorage,
// plus ZIP import and export for the Package Explorer.

import { EXAMPLES } from './example-projects.js';
export { EXAMPLES };

const KEY = 'playtheclipse.workspace.v2';

export const SAMPLES = {
  java: [
    {
      path: 'src/HelloWasm.java',
      text: `public class HelloWasm {
    public static void main(String[] args) {
        System.out.println("PlayTheClipse, 브라우저에서 자바를 실행합니다.");
        int sum = 0;
        for (int i = 1; i <= 10; i++) {
            sum += i;
        }
        System.out.println("1부터 10까지의 합: " + sum);
        System.out.println("실행 스레드: " + Thread.currentThread().getName());
        System.out.println("자바 버전: " + System.getProperty("java.version"));
    }
}
`
    },
    {
      path: 'src/StudentReport.java',
      text: `import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;

public class StudentReport {
    public static void main(String[] args) throws Exception {
        Class.forName("oracle.jdbc.OracleDriver");
        Connection con = DriverManager.getConnection(
                "jdbc:oracle:thin:@localhost:1521:xe", "scott", "tiger");
        System.out.println("Oracle Student DB 연결 성공: " + con.getCatalog());

        String sql = "SELECT S.STUDENT_NO, S.NAME, S.DEPT, ROUND(AVG(E.SCORE), 1) AS AVG_SCORE "
                   + "FROM STUDENT S JOIN ENROLL E ON S.STUDENT_NO = E.STUDENT_NO "
                   + "GROUP BY S.STUDENT_NO, S.NAME, S.DEPT ORDER BY AVG_SCORE DESC";
        PreparedStatement ps = con.prepareStatement(sql);
        ResultSet rs = ps.executeQuery();
        System.out.println("학번        이름      학과            평균점수");
        System.out.println("-------------------------------------------------");
        while (rs.next()) {
            System.out.printf("%-10s %-6s %-14s %6.1f%n",
                    rs.getString("STUDENT_NO"), rs.getString("NAME"),
                    rs.getString("DEPT"), rs.getDouble("AVG_SCORE"));
        }
        con.close();
        System.out.println("조회 완료");
    }
}
`
    }
  ],
  sql: [
    {
      path: 'sql/student_queries.sql',
      text: `-- 교육용 Oracle Student DB 실습 스크립트
SELECT * FROM STUDENT WHERE GRADE = 3 ORDER BY STUDENT_NO;

SELECT DEPTNO, COUNT(*) AS 인원, ROUND(AVG(SAL), 2) AS 평균급여
FROM EMP
GROUP BY DEPTNO
ORDER BY DEPTNO;

SELECT S.NAME, C.TITLE, E.SCORE,
       DECODE(E.STAT, '이수', 'O', '수강', 'ING', 'X') AS 상태
FROM ENROLL E
JOIN STUDENT S ON S.STUDENT_NO = E.STUDENT_NO
JOIN COURSE C ON C.COURSE_NO = E.COURSE_NO
WHERE E.SCORE >= 90
ORDER BY E.SCORE DESC;
`
    }
  ],
  web: [
    {
      path: 'src/webapp/StudentServlet.java',
      text: `package webapp;

import java.io.IOException;
import java.io.PrintWriter;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.PreparedStatement;
import java.sql.ResultSet;

import javax.servlet.ServletException;
import javax.servlet.annotation.WebServlet;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

@WebServlet("/student")
public class StudentServlet extends HttpServlet {
    private static final long serialVersionUID = 1L;

    protected void doGet(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        response.setContentType("text/html; charset=UTF-8");
        PrintWriter out = response.getWriter();
        HttpSession session = request.getSession();
        Integer visits = (Integer) session.getAttribute("visits");
        visits = visits == null ? 1 : visits + 1;
        session.setAttribute("visits", visits);

        String dept = request.getParameter("dept");
        out.println("<!DOCTYPE html><html><head><meta charset='utf-8'>");
        out.println("<title>학생 명단</title></head><body>");
        out.println("<h1>학생 명단 (Servlet + Oracle Student DB)</h1>");
        out.println("<p>세션 " + session.getId() + " / 방문 " + visits + "회</p>");
        out.println("<form method='get' action='/app/student'>학과: ");
        out.println("<input name='dept' value='" + (dept == null ? "" : dept) + "'>");
        out.println("<button>조회</button></form>");
        try {
            Class.forName("oracle.jdbc.OracleDriver");
            Connection con = DriverManager.getConnection(
                    "jdbc:oracle:thin:@localhost:1521:xe", "scott", "tiger");
            PreparedStatement ps = con.prepareStatement(
                    "SELECT STUDENT_NO, NAME, DEPT, GRADE FROM STUDENT WHERE DEPT LIKE ? ORDER BY STUDENT_NO");
            ps.setString(1, dept == null || dept.isEmpty() ? "%" : "%" + dept + "%");
            ResultSet rs = ps.executeQuery();
            out.println("<table><tr><th>학번</th><th>이름</th><th>학과</th><th>학년</th></tr>");
            int count = 0;
            while (rs.next()) {
                count++;
                out.println("<tr><td>" + rs.getString(1) + "</td><td>" + rs.getString(2)
                        + "</td><td>" + rs.getString(3) + "</td><td>" + rs.getInt(4) + "</td></tr>");
            }
            out.println("</table><p>총 " + count + "명</p>");
            con.close();
        } catch (Exception e) {
            out.println("<pre>DB 오류: " + e.getMessage() + "</pre>");
        }
        out.println("</body></html>");
    }

    protected void doPost(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException {
        request.setCharacterEncoding("UTF-8");
        response.setContentType("text/html; charset=UTF-8");
        PrintWriter out = response.getWriter();
        out.println("<html><head><meta charset='utf-8'></head><body>");
        out.println("<h1>등록 요청 접수</h1>");
        out.println("<p>이름: " + request.getParameter("name") + "</p>");
        out.println("<p>학과: " + request.getParameter("dept") + "</p>");
        out.println("</body></html>");
    }
}
`
    },
    {
      path: 'WebContent/students.jsp',
      text: `<%@ page contentType="text/html; charset=UTF-8" import="java.sql.*" %>
<%
    String grade = request.getParameter("grade");
    int g = grade == null ? 3 : Integer.parseInt(grade);
%>
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>JSP 학생 목록</title></head>
<body>
<h1>JSP 학생 목록</h1>
<p>학년 필터: <%= g %></p>
<ul>
<%
    Class.forName("oracle.jdbc.OracleDriver");
    Connection con = DriverManager.getConnection("jdbc:oracle:thin:@localhost:1521:xe", "scott", "tiger");
    PreparedStatement ps = con.prepareStatement("SELECT NAME, DEPT FROM STUDENT WHERE GRADE = ? ORDER BY NAME");
    ps.setInt(1, g);
    ResultSet rs = ps.executeQuery();
    while (rs.next()) {
%>
  <li><%= rs.getString("NAME") %> / <%= rs.getString("DEPT") %></li>
<%
    }
    con.close();
%>
</ul>
<p>요청 방식: <%= request.getMethod() %>, URI: <%= request.getRequestURI() %></p>
</body>
</html>
`
    },
    {
      path: 'WebContent/index.jsp',
      text: `<%@ page contentType="text/html; charset=UTF-8" %>
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>PlayTheClipse Web</title></head>
<body>
<h1>Apache Tomcat 8.5 (browser runtime)</h1>
<p>현재 시각: <%= new java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss").format(new java.util.Date()) %></p>
<p><a href="/app/students.jsp?grade=3">3학년 명단 보기</a></p>
<p><a href="/app/student?dept=빅데이터">Servlet으로 조회</a></p>
<form method="post" action="/app/student">
  <input name="name" placeholder="이름">
  <input name="dept" placeholder="학과">
  <button>등록</button>
</form>
</body>
</html>
`
    },
    {
      path: 'WebContent/WEB-INF/web.xml',
      text: `<?xml version="1.0" encoding="UTF-8"?>
<web-app xmlns="http://xmlns.jcp.org/xml/ns/javaee" version="3.1">
  <display-name>StudentWeb</display-name>
  <welcome-file-list>
    <welcome-file>index.jsp</welcome-file>
  </welcome-file-list>
</web-app>
`
    }
  ]
};

function instantiateExample(id, name) {
  const template = EXAMPLES[id];
  // Stable namespace from the workspace name, not from the exercise data.
  // The bundled templates contain only the listed SQL identifiers.
  const namespace = 'ptc_' + Array.from(name, c => c.codePointAt(0).toString(16)).join('_') + '_';
  const ids = new RegExp('\\b(' + template.tables.join('|') + ')\\b', 'gi');
  const files = template.files.map(f => ({ ...f, text: f.text.replace(ids, id => namespace + id) }));
  return {
    name, kind: 'web', open: true, exampleId: id, files,
    seedTables: template.tables.map(t => namespace + t),
    seedText: template.seedFiles.map(path => files.find(f => f.path === path).text).join(';\n')
  };
}

function defaultWorkspace() {
  return {
    exampleCatalogVersion: 1,
    projects: [
      { name: 'HelloJava', kind: 'java', open: true, files: SAMPLES.java.map(f => ({ ...f })) },
      { name: 'StudentDB', kind: 'db', open: true, files: SAMPLES.sql.map(f => ({ ...f })) },
      { name: 'StudentWeb', kind: 'web', open: true, files: SAMPLES.web.map(f => ({ ...f })) },
      ...Object.keys(EXAMPLES).map(id => instantiateExample(id, id))
    ]
  };
}

export class Workspace {
  constructor() {
    this.load();
  }

  load() {
    try {
      const raw = localStorage.getItem(KEY);
      this.data = raw ? JSON.parse(raw) : defaultWorkspace();
    } catch (e) {
      this.data = defaultWorkspace();
    }
    if (!this.data || !Array.isArray(this.data.projects) || !this.data.projects.length) {
      this.data = defaultWorkspace();
    }
    if (this.data.exampleCatalogVersion !== 1) {
      for (const id of Object.keys(EXAMPLES)) {
        if (!this.project(id)) this.data.projects.push(instantiateExample(id, id));
      }
      this.data.exampleCatalogVersion = 1;
      this.save();
    }
  }

  save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(this.data));
    } catch (e) {
      // storage full: keep working in memory
    }
  }

  reset() {
    this.data = defaultWorkspace();
    this.save();
  }

  projects() {
    return this.data.projects;
  }

  project(name) {
    return this.data.projects.find(p => p.name === name);
  }

  split(path) {
    const i = path.indexOf('/');
    if (i < 0) return { project: null, rel: path };
    const head = path.slice(0, i);
    const rest = path.slice(i + 1);
    if (this.project(head)) return { project: head, rel: rest };
    return { project: null, rel: path };
  }

  files() {
    const out = [];
    for (const p of this.data.projects) {
      for (const f of p.files) out.push({ ...f, project: p.name, kind: p.kind });
    }
    return out;
  }

  find(path) {
    const { project, rel } = this.split(path);
    if (project) {
      const p = this.project(project);
      const f = p && p.files.find(x => x.path === rel);
      return f ? { ...f, project: p.name, kind: p.kind } : null;
    }
    for (const p of this.data.projects) {
      const f = p.files.find(x => x.path === rel || x.path === path);
      if (f) return { ...f, project: p.name, kind: p.kind };
    }
    return null;
  }

  projectOf(path) {
    const { project, rel } = this.split(path);
    if (project) {
      const p = this.project(project);
      return p?.files.some(f => f.path === rel) ? p : null;
    }
    return this.data.projects.find(p => p.files.some(f => f.path === rel || f.path === path)) || null;
  }

  write(path, text) {
    const p = this.projectOf(path);
    if (!p) return false;
    const { rel } = this.split(path);
    const f = p.files.find(x => x.path === rel || x.path === path);
    if (!f) return false;
    f.text = text;
    this.save();
    return true;
  }

  createProject(name, kind) {
    if (this.project(name)) return false;
    this.data.projects.push({ name, kind: kind || 'java', open: true, files: [] });
    this.save();
    return true;
  }

  addExample(id) {
    if (!Object.hasOwn(EXAMPLES, id)) return null;
    let name = id;
    for (let suffix = 2; this.project(name); suffix++) name = id + '-' + suffix;
    this.data.projects.push(instantiateExample(id, name));
    this.save();
    return name;
  }

  deleteProject(name) {
    this.data.projects = this.data.projects.filter(p => p.name !== name);
    this.save();
  }

  createFile(path, text) {
    const parts = path.split('/');
    const project = this.data.projects.find(p => p.name === parts[0]);
    if (!project) return false;
    const rel = parts.slice(1).join('/');
    if (!rel) return false;
    if (project.files.some(f => f.path === rel)) return false;
    project.files.push({ path: rel, text: text || '' });
    this.save();
    return true;
  }

  deleteFile(path) {
    const p = this.projectOf(path);
    if (!p) return false;
    const { rel } = this.split(path);
    const before = p.files.length;
    p.files = p.files.filter(f => f.path !== rel && f.path !== path);
    if (p.files.length !== before) {
      this.save();
      return true;
    }
    return false;
  }

  renameFile(path, nextPath) {
    const p = this.projectOf(path);
    if (!p) return false;
    const { rel } = this.split(path);
    const f = p.files.find(x => x.path === rel || x.path === path);
    if (!f) return false;
    f.path = nextPath;
    this.save();
    return true;
  }

  exportFiles() {
    return this.files().map(f => ({ name: `${f.project}/${f.path}`, text: f.text, ...(f.encoding ? { encoding: f.encoding } : {}) }));
  }

  importFiles(entries) {
    let count = 0;
    const importedProjects = new Set();
    for (const e of entries) {
      const parts = String(e.name).replace(/\\/g, '/').split('/').filter(Boolean);
      if (parts.length < 2) continue;
      const projectName = parts[0];
      const rel = parts.slice(1).join('/');
      if (parts.some(part => part === '.' || part === '..' || /[\x00-\x1f]/.test(part))) continue;
      let p = this.project(projectName);
      if (!p) {
        p = { name: projectName, kind: 'java', open: true, files: [] };
        this.data.projects.push(p);
        importedProjects.add(projectName);
      }
      if (importedProjects.has(projectName) && /^(?:WebContent|src\/main\/webapp)\//.test(rel)) p.kind = 'web';
      const existing = p.files.find(f => f.path === rel);
      if (existing) {
        existing.text = e.text;
        if (e.encoding === 'base64') existing.encoding = 'base64';
        else delete existing.encoding;
      } else p.files.push({ path: rel, text: e.text, ...(e.encoding === 'base64' ? { encoding: 'base64' } : {}) });
      count++;
    }
    this.save();
    return count;
  }
}

// ---------------------------------------------------------------- ZIP support

const crcTable = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(bytes) {
  let c = 0xFFFFFFFF;
  for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ 0xFFFFFFFF) >>> 0;
}

export function makeZip(files) {
  const enc = new TextEncoder();
  const chunks = [];
  const central = [];
  let offset = 0;
  const now = new Date();
  const dosTime = ((now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1)) & 0xFFFF;
  const dosDate = (((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate()) & 0xFFFF;

  for (const f of files) {
    const nameBytes = enc.encode(f.name);
    const data = f.encoding === 'base64' ? Uint8Array.from(atob(f.text), c => c.charCodeAt(0)) : enc.encode(f.text || '');
    const crc = crc32(data);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true);
    local.setUint16(8, 0, true);
    local.setUint16(10, dosTime, true);
    local.setUint16(12, dosDate, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, data.length, true);
    local.setUint32(22, data.length, true);
    local.setUint16(26, nameBytes.length, true);
    local.setUint16(28, 0, true);
    chunks.push(new Uint8Array(local.buffer), nameBytes, data);
    central.push({ nameBytes, crc, size: data.length, offset });
    offset += 30 + nameBytes.length + data.length;
  }
  const cdStart = offset;
  for (const c of central) {
    const cd = new DataView(new ArrayBuffer(46));
    cd.setUint32(0, 0x02014b50, true);
    cd.setUint16(4, 20, true);
    cd.setUint16(6, 20, true);
    cd.setUint16(8, 0x0800, true);
    cd.setUint16(10, 0, true);
    cd.setUint16(12, dosTime, true);
    cd.setUint16(14, dosDate, true);
    cd.setUint32(16, c.crc, true);
    cd.setUint32(20, c.size, true);
    cd.setUint32(24, c.size, true);
    cd.setUint16(28, c.nameBytes.length, true);
    cd.setUint32(42, c.offset, true);
    chunks.push(new Uint8Array(cd.buffer), c.nameBytes);
    offset += 46 + c.nameBytes.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, central.length, true);
  end.setUint16(10, central.length, true);
  end.setUint32(12, offset - cdStart, true);
  end.setUint32(16, cdStart, true);
  chunks.push(new Uint8Array(end.buffer));
  return new Blob(chunks, { type: 'application/zip' });
}

export async function readZip(file) {
  const maxBytes = 8 * 1024 * 1024;
  if (file.size > maxBytes) throw new Error('ZIP 파일은 최대 8 MiB입니다.');
  const buf = new Uint8Array(await file.arrayBuffer());
  const view = new DataView(buf.buffer);
  let eocd = -1;
  for (let i = buf.length - 22; i >= 0 && i > buf.length - 66000; i--) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) throw new Error('ZIP 끝 레코드를 찾을 수 없습니다.');
  const count = view.getUint16(eocd + 10, true);
  if (count > 2500) throw new Error('ZIP은 최대 2,500개 항목을 지원합니다.');
  let unpackedTotal = 0;
  let ptr = view.getUint32(eocd + 16, true);
  const dec = new TextDecoder('utf-8', { fatal: true });
  const out = [];
  for (let k = 0; k < count; k++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const method = view.getUint16(ptr + 10, true);
    const compSize = view.getUint32(ptr + 20, true);
    const expectedBytes = view.getUint32(ptr + 24, true);
    const expectedCrc = view.getUint32(ptr + 16, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localOff = view.getUint32(ptr + 42, true);
    const name = dec.decode(buf.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;
    if (name.endsWith('/')) continue;
    const lNameLen = view.getUint16(localOff + 26, true);
    const lExtraLen = view.getUint16(localOff + 28, true);
    const dataStart = localOff + 30 + lNameLen + lExtraLen;
    if (dataStart + compSize > buf.length || unpackedTotal + expectedBytes > maxBytes) throw new Error('ZIP 압축 해제 용량 또는 경계가 올바르지 않습니다.');
    const raw = buf.subarray(dataStart, dataStart + compSize);
    let data;
    if (method === 0) data = raw;
    else if (method === 8) {
      const reader = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
      data = new Uint8Array(expectedBytes);
      let written = 0;
      try {
        for (;;) {
          const next = await reader.read();
          if (next.done) break;
          if (written + next.value.length > expectedBytes) throw new Error('ZIP 항목 크기가 일치하지 않습니다.');
          data.set(next.value, written);
          written += next.value.length;
        }
        if (written !== expectedBytes) throw new Error('ZIP 항목 크기가 일치하지 않습니다.');
      } finally { await reader.cancel(); }
    } else continue;
    if (data.length !== expectedBytes || crc32(data) !== expectedCrc) throw new Error('ZIP 항목을 검증하지 못했습니다.');
    unpackedTotal += data.length;
    let text;
    if (!/\.(?:png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|mp[34]|ogg|pdf|jar|class|zip|war)$/i.test(name)) {
      try { text = dec.decode(data); } catch { /* Preserve non-UTF-8 bytes without corrupting them. */ }
    }
    if (text !== undefined) out.push({ name, text });
    else {
      let binary = '';
      for (let offset = 0; offset < data.length; offset += 8192) binary += String.fromCharCode(...data.subarray(offset, offset + 8192));
      out.push({ name, text: btoa(binary), encoding: 'base64' });
    }
  }
  return out;
}

export function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
