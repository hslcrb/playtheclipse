import json
import re
import subprocess
import sys
from pathlib import Path
if len(sys.argv) != 2:
    sys.exit("Usage: python3 tools/build-examples.py /path/to/ieip-oracel-jsp-practice")
upstream = Path(sys.argv[1]).resolve()
revision = subprocess.check_output(['git', '-C', str(upstream), 'rev-parse', 'HEAD'], text=True).strip()
if revision != 'f7b488a1cbe46777f132ef08d8212b89ea817993':
    sys.exit('Unexpected upstream commit. Review compatibility before upgrading the pinned revision.')
if subprocess.check_output(['git', '-C', str(upstream), 'status', '--porcelain', '--', 'hrdKorea', 'LICENSE'], text=True):
    sys.exit('Expected a clean upstream checkout.')
root = upstream / 'hrdKorea'
templates={}
db='<%@ page import="java.sql.*" %><%\nClass.forName("oracle.jdbc.OracleDriver");\nConnection con = DriverManager.getConnection("jdbc:oracle:thin:@localhost:1521:xe", "", "");\n%>\n'
page='<%@ page contentType="text/html; charset=UTF-8" %>\n'
inc='<%@ include file="db.jsp" %>\n'
header='<jsp:include page="header.jsp"/>\n'
footer='<jsp:include page="footer.jsp"/>\n'
esc='''<%!
String h(String s) {
  return s == null ? "" : s.replace("&","&amp;").replace("<","&lt;").replace(">","&gt;").replace("\\"","&quot;");
}
%>
'''
def layout(content):
 return page+'<!doctype html><html lang="ko"><head><meta charset="utf-8"></head><body>'+header+content+footer+'</body></html>\n'
def post_schedule():
 return page+inc+'''<%
String date = request.getParameter("do_date");
String member = request.getParameter("fk_member");
String memo = request.getParameter("do_memo");
if (date == null || !date.matches("[0-9]{8}") || member == null || member.trim().isEmpty() || memo == null || memo.trim().isEmpty()) {
    response.setStatus(400);
%><p>일자(YYYYMMDD), 회원번호, 메모를 모두 입력하세요.</p><a href="join.jsp">돌아가기</a><%
} else {
    ResultSet next = con.prepareStatement("SELECT NVL(MAX(pk_schedule), 0) + 1 AS n FROM tbl_schedule").executeQuery();
    next.next();
    PreparedStatement ps = con.prepareStatement("INSERT INTO tbl_schedule (pk_schedule, do_date, do_memo, fk_member) VALUES (?, TO_DATE(?, 'YYYYMMDD'), ?, ?)");
    ps.setInt(1, next.getInt("n"));
    ps.setString(2, date);
    ps.setString(3, memo.trim());
    ps.setString(4, member.trim());
    ps.executeUpdate();
    ps.close(); next.close(); con.close();
%><p>일정을 등록했습니다.</p><a href="datelist.jsp">일정현황</a><%
}
%>
'''
def schedule_list():
 return layout(inc+esc+'''<h2>일정현황</h2>
<table border="1"><thead><tr><th>번호</th><th>일자</th><th>메모</th><th>회원</th></tr></thead><tbody>
<% ResultSet rows = con.prepareStatement("SELECT s.pk_schedule, TO_CHAR(s.do_date, 'YYYY-MM-DD') AS d, s.do_memo, m.name FROM tbl_schedule s JOIN tbl_member m ON s.fk_member = m.pk_member ORDER BY s.pk_schedule").executeQuery();
while (rows.next()) { %>
<tr><td><%=rows.getInt("pk_schedule")%></td><td><%=h(rows.getString("d"))%></td><td><%=h(rows.getString("do_memo"))%></td><td><%=h(rows.getString("name"))%></td></tr>
<% } rows.close(); con.close(); %></tbody></table>''')
def member_list():
 return layout(inc+esc+'''<h2>회원현황</h2><table border="1"><thead><tr><th>번호</th><th>이름</th><th>등급</th></tr></thead><tbody>
<% ResultSet rows = con.prepareStatement("SELECT pk_member, name, grade FROM tbl_member ORDER BY pk_member").executeQuery();
while (rows.next()) { %><tr><td><%=h(rows.getString("pk_member"))%></td><td><%=h(rows.getString("name"))%></td><td><%=h(rows.getString("grade"))%></td></tr>
<% } rows.close(); con.close(); %></tbody></table>''')
for name,title in [('Practice0609','일정 관리 실습'),('sched_20260715','회원 일정 관리'),('shop_30213','쇼핑몰 회원 관리')]:
 src=root/name/'src/main/webapp'
 files={p.name:p.read_text().replace('\ufeff','') for p in sorted(src.iterdir()) if p.is_file() and p.suffix in ('.jsp','.js','.sql')}
 files['db.jsp']=db
 if name=='shop_30213':
  files.pop('db.sql',None) # schedule SQL in shop folder is not used by this app
  files['header.jsp']='<header><h1>쇼핑몰 회원관리 프로그램 v1.0</h1><nav><a href="join.jsp">회원등록</a> · <a href="list.jsp">회원목록</a> · <a href="sales.jsp">회원매출</a> · <a href="index.jsp">홈</a></nav></header>'
  for file in ('index.jsp','join.jsp','list.jsp','sales.jsp'):
   s=files[file]
   if file=='index.jsp':
    s=re.sub(r'(</h3>).*?(<jsp:include page="footer.jsp")',r'\1<p>회원 등록, 목록 조회, 회원별 매출 집계를 연습하는 프로젝트입니다.</p>\2',s,flags=re.S)
    s=s.replace('일정 관리 프로그램','쇼핑몰 회원관리 프로그램')
   s=re.sub(r'<script[^>]*src="check.js"[^>]*></script>','<script><%@ include file="check.js" %></script>',s)
   if file in ('list.jsp','sales.jsp'):
    s=s.replace('<% request.setCharacterEncoding("utf-8"); %>',esc+'<% request.setCharacterEncoding("utf-8"); %>')
    if esc not in s: s=esc+s
    s=re.sub(r'<%=\s*(\w+\.getString\("[^"]+"\))\s*%>',r'<%= h(\1) %>',s)
   files[file]=s
  files['joinok.jsp']=files['joinok.jsp'].split('<script>')[0]+'<p>회원을 등록했습니다.</p><a href="list.jsp">회원목록</a>\n'
  files['sql.sql']=re.sub(r"'010-1111-\d{4}','[^']+'","'000-0000-0000','실습용 주소'",files['sql.sql'])
  names=['member_tbl_02','money_tbl_02']
  seeds=['sql.sql']
 else:
  files['header.jsp']='<header><h1>'+title+'</h1><nav><a href="join.jsp">일정등록</a> · <a href="member.jsp">회원현황</a> · <a href="datelist.jsp">일정현황</a> · <a href="index.jsp">홈</a></nav></header>'
  files['join.jsp']=layout('''<h2>일정등록</h2>
<form method="post" action="date.jsp">
  <label>일정일자 <input name="do_date" placeholder="YYYYMMDD" inputmode="numeric" pattern="[0-9]{8}" required></label>
  <label>회원번호 <input name="fk_member" placeholder="M0001" required></label>
  <label>일정메모 <input name="do_memo" maxlength="100" required></label>
  <button type="submit">등록</button>
</form>''')
  files['date.jsp']=post_schedule()
  files['datelist.jsp']=schedule_list()
  files['member.jsp']=member_list()
  names=['tbl_member','tbl_schedule']
  seeds=['db.sql' if name=='Practice0609' else 'sql.sql']
  if name=='Practice0609':
   files['d_list.jsp']=files['datelist.jsp']
   # The source also contains the shopping exercise; keep those routes usable.
   names+=['member_tbl_02','money_tbl_02']
   seeds+=['sql.sql']
   files['header.jsp']=files['header.jsp'].replace(' · <a href="index.jsp">',' · <a href="list.jsp">쇼핑몰 회원</a> · <a href="sales.jsp">쇼핑몰 매출</a> · <a href="index.jsp">')
   files['sql.sql']=re.sub(r"'010-1111-\d{4}','[^']+'","'000-0000-0000','실습용 주소'",files['sql.sql'])
   files['joinok.jsp']=files['joinok.jsp'].split('<script>')[0]+'<p>회원을 등록했습니다.</p><a href="list.jsp">회원목록</a>\n'
   for file in ('list.jsp','sales.jsp'):
    s=esc+files[file]
    files[file]=re.sub(r'<%=\s*(\w+\.getString\("[^"]+"\))\s*%>',r'<%= h(\1) %>',s)
 # Oracle DATE values in the student scripts are YYYYMMDD string literals.
 for fn in seeds:
  files[fn]=';\n'.join(stmt.strip() for stmt in files[fn].split(';') if re.match(r'\s*(CREATE TABLE|INSERT INTO)\b',stmt,re.I))+';\n'
  files[fn]=re.sub(r"'([0-9]{8})'",r"TO_DATE('\1', 'YYYYMMDD')",files[fn])
  files[fn]=files[fn].replace('PRIMARY KEY(custno, salenol)', 'PRIMARY KEY(salenol)')
 templates[name]={'title':title,'tables':names,'seedFiles':['WebContent/'+p for p in seeds],
   'files':[{'path':'WebContent/'+k,'text':v} for k,v in sorted(files.items())]}
out=Path('src/web/js/example-projects.js')
out.write_text('// Browser-adapted exercise templates. Origin and MIT notice: EXAMPLE-PROJECTS.md.\nexport const EXAMPLES = '+json.dumps(templates,ensure_ascii=False,indent=2)+';\n')
