// Browser-adapted exercise templates. Origin and MIT notice: EXAMPLE-PROJECTS.md.
export const EXAMPLES = {
  "Practice0609": {
    "title": "일정 관리 실습",
    "tables": [
      "tbl_member",
      "tbl_schedule",
      "member_tbl_02",
      "money_tbl_02"
    ],
    "seedFiles": [
      "WebContent/db.sql",
      "WebContent/sql.sql"
    ],
    "files": [
      {
        "path": "WebContent/check.js",
        "text": "function chk(){\n\tif(document.frm.do_date.value==\"\"){\n\t\talert(\"일자가 등록되지 않았습니다.\");\n\t\tdocument.frm.do_date.focus();\n\t\treturn false;\n\t}\n\tif(document.frm.fk_member.value==\"\"){\n\t\talert(\"회원번호를 입력하지 않고 무엇했느냐. 다시하거라.\");\n\t\tdocument.frm.fk_member.focus();\n\t\treturn false;\n\t}\n\tif(document.frm.do_memo.value==\"\"){\n\t\talert(\"메모를 입력하거라.\");\n\t\tdocument.frm.do_memo.focus();\n\t\treturn false;\n\t}\n\treturn true;\n}\n\n\n/** I HAVE A PEN, I HAVE AN APLLE. OH! APPLE PEN. */\n/** I HAVE A PEN, I HAVE A PINEAPLLE. OH! PINEAPPLE PEN. */\n/** APPLE PNE, PINEAPPLE PEN. OH!*/\n/** PEN PINEAPPLE APPLE PEN.*/"
      },
      {
        "path": "WebContent/d_list.jsp",
        "text": "<%@ page contentType=\"text/html; charset=UTF-8\" %>\n<!doctype html><html lang=\"ko\"><head><meta charset=\"utf-8\"></head><body><jsp:include page=\"header.jsp\"/>\n<%@ include file=\"db.jsp\" %>\n<%!\nString h(String s) {\n  return s == null ? \"\" : s.replace(\"&\",\"&amp;\").replace(\"<\",\"&lt;\").replace(\">\",\"&gt;\").replace(\"\\\"\",\"&quot;\");\n}\n%>\n<h2>일정현황</h2>\n<table border=\"1\"><thead><tr><th>번호</th><th>일자</th><th>메모</th><th>회원</th></tr></thead><tbody>\n<% ResultSet rows = con.prepareStatement(\"SELECT s.pk_schedule, TO_CHAR(s.do_date, 'YYYY-MM-DD') AS d, s.do_memo, m.name FROM tbl_schedule s JOIN tbl_member m ON s.fk_member = m.pk_member ORDER BY s.pk_schedule\").executeQuery();\nwhile (rows.next()) { %>\n<tr><td><%=rows.getInt(\"pk_schedule\")%></td><td><%=h(rows.getString(\"d\"))%></td><td><%=h(rows.getString(\"do_memo\"))%></td><td><%=h(rows.getString(\"name\"))%></td></tr>\n<% } rows.close(); con.close(); %></tbody></table><jsp:include page=\"footer.jsp\"/>\n</body></html>\n"
      },
      {
        "path": "WebContent/date.jsp",
        "text": "<%@ page contentType=\"text/html; charset=UTF-8\" %>\n<%@ include file=\"db.jsp\" %>\n<%\nString date = request.getParameter(\"do_date\");\nString member = request.getParameter(\"fk_member\");\nString memo = request.getParameter(\"do_memo\");\nif (date == null || !date.matches(\"[0-9]{8}\") || member == null || member.trim().isEmpty() || memo == null || memo.trim().isEmpty()) {\n    response.setStatus(400);\n%><p>일자(YYYYMMDD), 회원번호, 메모를 모두 입력하세요.</p><a href=\"join.jsp\">돌아가기</a><%\n} else {\n    ResultSet next = con.prepareStatement(\"SELECT NVL(MAX(pk_schedule), 0) + 1 AS n FROM tbl_schedule\").executeQuery();\n    next.next();\n    PreparedStatement ps = con.prepareStatement(\"INSERT INTO tbl_schedule (pk_schedule, do_date, do_memo, fk_member) VALUES (?, TO_DATE(?, 'YYYYMMDD'), ?, ?)\");\n    ps.setInt(1, next.getInt(\"n\"));\n    ps.setString(2, date);\n    ps.setString(3, memo.trim());\n    ps.setString(4, member.trim());\n    ps.executeUpdate();\n    ps.close(); next.close(); con.close();\n%><p>일정을 등록했습니다.</p><a href=\"datelist.jsp\">일정현황</a><%\n}\n%>\n"
      },
      {
        "path": "WebContent/datelist.jsp",
        "text": "<%@ page contentType=\"text/html; charset=UTF-8\" %>\n<!doctype html><html lang=\"ko\"><head><meta charset=\"utf-8\"></head><body><jsp:include page=\"header.jsp\"/>\n<%@ include file=\"db.jsp\" %>\n<%!\nString h(String s) {\n  return s == null ? \"\" : s.replace(\"&\",\"&amp;\").replace(\"<\",\"&lt;\").replace(\">\",\"&gt;\").replace(\"\\\"\",\"&quot;\");\n}\n%>\n<h2>일정현황</h2>\n<table border=\"1\"><thead><tr><th>번호</th><th>일자</th><th>메모</th><th>회원</th></tr></thead><tbody>\n<% ResultSet rows = con.prepareStatement(\"SELECT s.pk_schedule, TO_CHAR(s.do_date, 'YYYY-MM-DD') AS d, s.do_memo, m.name FROM tbl_schedule s JOIN tbl_member m ON s.fk_member = m.pk_member ORDER BY s.pk_schedule\").executeQuery();\nwhile (rows.next()) { %>\n<tr><td><%=rows.getInt(\"pk_schedule\")%></td><td><%=h(rows.getString(\"d\"))%></td><td><%=h(rows.getString(\"do_memo\"))%></td><td><%=h(rows.getString(\"name\"))%></td></tr>\n<% } rows.close(); con.close(); %></tbody></table><jsp:include page=\"footer.jsp\"/>\n</body></html>\n"
      },
      {
        "path": "WebContent/db.jsp",
        "text": "<%@ page import=\"java.sql.*\" %><%\nClass.forName(\"oracle.jdbc.OracleDriver\");\nConnection con = DriverManager.getConnection(\"jdbc:oracle:thin:@localhost:1521:xe\", \"\", \"\");\n%>\n"
      },
      {
        "path": "WebContent/db.sql",
        "text": "CREATE TABLE tbl_member (\n\tpk_member VARCHAR2(5) NOT NULL,\n\tname VARCHAR2(20) NOT NULL,\n\tgrade VARCHAR2(255),\n\tPRIMARY KEY(pk_member)\n);\nINSERT INTO tbl_member VALUES ('M0001', '홍길동', '의적');\nINSERT INTO tbl_member VALUES ('M0002', '심청', '효녀');\nINSERT INTO tbl_member VALUES ('M0003', '세종', '대왕');\nINSERT INTO tbl_member VALUES ('M0004', '이순신', '장군');\nINSERT INTO tbl_member VALUES ('M0005', '장영실', '과학자');\nCREATE TABLE tbl_schedule (\n\tpk_schedule NUMBER(5) NOT NULL,\n\tdo_date DATE NOT NULL,\n\tdo_memo VARCHAR2(100) NOT NULL,\n\tfk_member VARCHAR2(5) NOT NULL,\n\tPRIMARY KEY(pk_schedule),\n\tFOREIGN KEY (fk_member) REFERENCES tbl_member (pk_member)\n);\nINSERT INTO tbl_schedule VALUES ('1', TO_DATE('20250101', 'YYYYMMDD'), '탐관오리 찾기', 'M0001');\nINSERT INTO tbl_schedule VALUES ('2', TO_DATE('20250201', 'YYYYMMDD'), '아버지 돌보기', 'M0002');\nINSERT INTO tbl_schedule VALUES ('3', TO_DATE('20250301', 'YYYYMMDD'), '한글 창제', 'M0003');\nINSERT INTO tbl_schedule VALUES ('4', TO_DATE('20250401', 'YYYYMMDD'), '거북선으로 국사 수호', 'M0004');\n"
      },
      {
        "path": "WebContent/footer.jsp",
        "text": "<%@ page language=\"java\" contentType=\"text/html; charset=UTF-8\"\n    pageEncoding=\"UTF-8\"%>\n<!DOCTYPE html>\n<html>\n<head>\n<meta charset=\"UTF-8\">\n<title>Insert title here</title>\n</head>\n<body>\n<footer style=\"background-color:yellow; text-align:center; position:fixed; bottom:0; width:100%;\">\n<h3>\nHRDKOREA Copyrightⓒ 2016 All Rights Reserved. Human Resource Development Service of Korea.\n</h3>\n</footer>\n</body>\n</html>"
      },
      {
        "path": "WebContent/header.jsp",
        "text": "<header><h1>일정 관리 실습</h1><nav><a href=\"join.jsp\">일정등록</a> · <a href=\"member.jsp\">회원현황</a> · <a href=\"datelist.jsp\">일정현황</a> · <a href=\"list.jsp\">쇼핑몰 회원</a> · <a href=\"sales.jsp\">쇼핑몰 매출</a> · <a href=\"index.jsp\">홈</a></nav></header>"
      },
      {
        "path": "WebContent/index.jsp",
        "text": "<%@ page language=\"java\" contentType=\"text/html; charset=UTF-8\"\n    pageEncoding=\"UTF-8\"%>\n<!DOCTYPE html>\n<html>\n<head>\n<meta charset=\"UTF-8\">\n<title>index</title>\n</head>\n<body>\n<jsp:include page=\"header.jsp\"></jsp:include>\n<h3 align=\"center\">쇼핑몰 회원관리 프로그램</h3>\n쇼핑몰 회원정보와 회원매출정보 데이터베이스를 구축하고 회원관리 프로그램을 작성하는 프로그램이다.<br>\n프로그램 작성 순서<br>\n1. 회원정보 테이블을 생성한다.<br>\n2. 매출정보 테이블을 생성한다. <br>\n3. 회원정보, 매출정보 테이블에 제시한 문제지의 참조데이터를 추가 생성한다.<br>\n4. 회원정보 입력 화면프로그램을 작성한다.<br>\n5. 회원정보 조회 프로그램을 작성한다.<br>\n6. 회원매출정보 조회 프로그램을 작성한다.<br><br>\n\n<jsp:include page=\"footer.jsp\"></jsp:include>\n</body>\n</html>"
      },
      {
        "path": "WebContent/join.jsp",
        "text": "<%@ page contentType=\"text/html; charset=UTF-8\" %>\n<!doctype html><html lang=\"ko\"><head><meta charset=\"utf-8\"></head><body><jsp:include page=\"header.jsp\"/>\n<h2>일정등록</h2>\n<form method=\"post\" action=\"date.jsp\">\n  <label>일정일자 <input name=\"do_date\" placeholder=\"YYYYMMDD\" inputmode=\"numeric\" pattern=\"[0-9]{8}\" required></label>\n  <label>회원번호 <input name=\"fk_member\" placeholder=\"M0001\" required></label>\n  <label>일정메모 <input name=\"do_memo\" maxlength=\"100\" required></label>\n  <button type=\"submit\">등록</button>\n</form><jsp:include page=\"footer.jsp\"/>\n</body></html>\n"
      },
      {
        "path": "WebContent/joinok.jsp",
        "text": "<%@ page language=\"java\" contentType=\"text/html; charset=UTF-8\"\n    pageEncoding=\"UTF-8\"%>\n<%@ include file=\"db.jsp\"%>\n<% request.setCharacterEncoding(\"utf-8\"); %>\n\n<%\nString custno = request.getParameter(\"custno\");\nString custname = request.getParameter(\"custname\");\nString phone = request.getParameter(\"phone\");\nString address = request.getParameter(\"address\");\nString joindate = request.getParameter(\"joindate\");\nString grade = request.getParameter(\"grade\");\nString city = request.getParameter(\"city\");\n\nString sql = \"insert into member_tbl_02 values(?,?,?,?,?,?,?)\";\n\nPreparedStatement pstmt = con.prepareStatement(sql);\n\npstmt.setString(1, custno);\npstmt.setString(2, custname);\npstmt.setString(3, phone);\npstmt.setString(4, address);\npstmt.setString(5, joindate);\npstmt.setString(6, grade);\npstmt.setString(7, city);\n\npstmt.executeUpdate();\n%>\n\n<p>회원을 등록했습니다.</p><a href=\"list.jsp\">회원목록</a>\n"
      },
      {
        "path": "WebContent/list.jsp",
        "text": "<%!\nString h(String s) {\n  return s == null ? \"\" : s.replace(\"&\",\"&amp;\").replace(\"<\",\"&lt;\").replace(\">\",\"&gt;\").replace(\"\\\"\",\"&quot;\");\n}\n%>\n<%-- 한우소머리국밥 레시피 --%>\n<%-- 1. 한우의 머리를 정육점에서 공수한다. --%>\n<%-- 2. 뼈도 공수하여 직접 사골을 우려 국물을 만든다. --%>\n<%-- 3. 머리를 국물에 넣는다. 그러면 완성이다. --%>\n\n<%-- 대한민국의 영토는 한반도와 그 부속도서로 한다. --%>\n<%-- 모든 국민은 참정권을 가진다... --%>\n\n<%@ page language=\"java\" contentType=\"text/html; charset=UTF-8\"\n    pageEncoding=\"UTF-8\"%>\n<%@ include file=\"db.jsp\"%>\n<% request.setCharacterEncoding(\"utf-8\"); %>\n<!DOCTYPE html>\n<html>\n<head>\n<meta charset=\"UTF-8\">\n<title>list.jsp</title>\n</head>\n<body>\n<jsp:include page=\"header.jsp\"></jsp:include>\n<h3 align=\"center\">회원목록조회</h3>\n<table align=\"center\" border=\"1\">\n\t<tr>\n\t\t<td width=\"100\">회원번호</td>\n\t\t<td width=\"100\">회원성명</td>\n\t\t<td width=\"200\">전화번호</td>\n\t\t<td width=\"200\">주소</td>\n\t\t<td width=\"100\">가입일자</td>\n\t\t<td width=\"100\">고객등급</td>\n\t\t<td width=\"100\">거주지역</td>\n\t</tr>\n\t\t<%\n\t\t\tString sql = \"select * from member_tbl_02 order by custno\";\n\t\t\tPreparedStatement pstmt = con.prepareStatement(sql);\n\t\t\tResultSet rs = pstmt.executeQuery();\n\t\t\twhile(rs.next()){\n\t\t%>\n\t<tr align=\"center\">\t\t\t\t\t\t\t<%-- 피자 시키면 오는 스파게티 마냥 꼬아진 미트 \"스파게티 코드\" --%>   \n\t\t<td> <%= h(rs.getString(\"custno\")) %></td>\n\t\t<td> <%= h(rs.getString(\"custname\")) %></td>\n\t\t<td> <%= h(rs.getString(\"phone\")) %></td>\n\t\t<td> <%= h(rs.getString(\"address\")) %></td>\n\t\t<td> <%= h(rs.getString(\"joindate\")) %></td>\n\t\t<td> <%\n\t\t\t\tString grade = rs.getString(\"grade\");\n\t\t\t\tswitch(grade){\n\t\t\t\t\t\tcase \"A\": out.print(\"VIP\"); break;\n\t\t\t\t\t\tcase \"B\": out.print(\"일반\"); break;\n\t\t\t\t\t\tcase \"C\": out.print(\"직원\"); break;\n\t\t\t\t}\n\t\t %></td>\n\t\t<td> <%= h(rs.getString(\"city\")) %> </td>\n\t</tr>\n<%\n\t}\n%>\n</table>\n\n<jsp:include page=\"footer.jsp\"></jsp:include>\n</body>\n</html>"
      },
      {
        "path": "WebContent/member.jsp",
        "text": "<%@ page contentType=\"text/html; charset=UTF-8\" %>\n<!doctype html><html lang=\"ko\"><head><meta charset=\"utf-8\"></head><body><jsp:include page=\"header.jsp\"/>\n<%@ include file=\"db.jsp\" %>\n<%!\nString h(String s) {\n  return s == null ? \"\" : s.replace(\"&\",\"&amp;\").replace(\"<\",\"&lt;\").replace(\">\",\"&gt;\").replace(\"\\\"\",\"&quot;\");\n}\n%>\n<h2>회원현황</h2><table border=\"1\"><thead><tr><th>번호</th><th>이름</th><th>등급</th></tr></thead><tbody>\n<% ResultSet rows = con.prepareStatement(\"SELECT pk_member, name, grade FROM tbl_member ORDER BY pk_member\").executeQuery();\nwhile (rows.next()) { %><tr><td><%=h(rows.getString(\"pk_member\"))%></td><td><%=h(rows.getString(\"name\"))%></td><td><%=h(rows.getString(\"grade\"))%></td></tr>\n<% } rows.close(); con.close(); %></tbody></table><jsp:include page=\"footer.jsp\"/>\n</body></html>\n"
      },
      {
        "path": "WebContent/sales.jsp",
        "text": "<%!\nString h(String s) {\n  return s == null ? \"\" : s.replace(\"&\",\"&amp;\").replace(\"<\",\"&lt;\").replace(\">\",\"&gt;\").replace(\"\\\"\",\"&quot;\");\n}\n%>\n<%-- 미더덕이라 부르는 것들의 상당수는 사실 오만둥이이다. --%>\n<%-- 진짜 미더덕은 꽤나 귀하고 맛있다고 한다. --%>\n<%-- 미더덕... 진정한 미더덕이 궁금하긴 하다. --%>\n\n<%@page import=\"java.text.DecimalFormat\"%>\n<%@ page language=\"java\" contentType=\"text/html; charset=UTF-8\"\n    pageEncoding=\"UTF-8\"%>\n<%@ include file=\"db.jsp\"%>\n<% request.setCharacterEncoding(\"utf-8\"); %>\n<!DOCTYPE html>\n<html>\n<head>\n<meta charset=\"UTF-8\">\n<title>sales.jsp</title>\n</head>\n<body>\n<jsp:include page=\"header.jsp\"></jsp:include>\n<h3 align=\"center\">회원매출조회</h3>\n<table border=\"1\" align=\"center\">\n\t<tr align=\"center\">\n\t\t<td>회원번호</td>\n\t\t<td>회원성명</td>\n\t\t<td>고객등급</td>\n\t\t<td>매출</td>\n\t</tr>\n\t<%\n\t// me.custno 뒤에 쉼표(,)를 추가하여 ORA-00923 오류를 해결했습니다.\n\tString sql = \"select me.custno, me.custname, me.grade, sum(mo.price) as price \"\n\t\t+ \"from member_tbl_02 me \"\n\t\t+ \"join money_tbl_02 mo on me.custno = mo.custno \"\n\t\t+ \"group by me.custno, me.custname, me.grade \"\n\t\t+ \"order by price desc \";\n\t\t\n\tPreparedStatement pstmt = con.prepareStatement(sql);\n\tResultSet rs = pstmt.executeQuery();\n\tDecimalFormat df = new DecimalFormat(\"￦###,###,###\");\n\t\n\twhile(rs.next()){\n\t\tString grade = rs.getString(\"grade\");\n\t\tswitch(grade){\n\t\t\tcase \"A\": grade=\"VIP\"; break;\n\t\t\tcase \"B\": grade=\"일반\"; break;\n\t\t\tcase \"C\": grade=\"직원\"; break;\n\t\t}\n\t\tint price = rs.getInt(\"price\");\n\t%>\n\t<tr align=\"center\">\n\t\t<td><%= h(rs.getString(\"custno\")) %></td>\n\t\t<td><%= h(rs.getString(\"custname\")) %></td>\n\t\t<td><%=grade %></td>\n\t\t<td><%=df.format(price) %></td>\n\t</tr>\n\t<%\n\t}\n\t\n\t// 안전한 자원 해제 처리 (시험 감점 방지)\n\tif(rs != null) rs.close();\n\tif(pstmt != null) pstmt.close();\n\t// 미더덕과 오만둥이는 엄연히 다르다.\n\t// 오만둥이는 '오만(온갖) 곳에 다 붙어산다' 란 뜻, 미더덕은 '물에서 나는 더덕' 이라는 뜻이다.\n\t\n\t%>\n</table>\n<jsp:include page=\"footer.jsp\"></jsp:include>\n</body>\n</html>\n"
      },
      {
        "path": "WebContent/sql.sql",
        "text": "CREATE TABLE member_tbl_02(\n\tcustno number(6) NOT NULL,\n\tcustname varchar2(20),\n\tphone varchar2(13),\n\taddress varchar2(60),\n\tjoindate date,\n\tgrade char(1),\n\tcity char(2),\n\tPRIMARY KEY(custno)\n);\nINSERT INTO member_tbl_02 VALUES (100001,'김행복','000-0000-0000','실습용 주소',TO_DATE('20151202', 'YYYYMMDD'),'A','01');\nINSERT INTO member_tbl_02 VALUES (100002,'이축복','000-0000-0000','실습용 주소',TO_DATE('20151206', 'YYYYMMDD'),'B','01');\nINSERT INTO member_tbl_02 VALUES (100003,'장믿음','000-0000-0000','실습용 주소',TO_DATE('20151001', 'YYYYMMDD'),'B','30');\nINSERT INTO member_tbl_02 VALUES (100004,'최사랑','000-0000-0000','실습용 주소',TO_DATE('20151113', 'YYYYMMDD'),'A','30');\nINSERT INTO member_tbl_02 VALUES (100005,'진평화','000-0000-0000','실습용 주소',TO_DATE('20151225', 'YYYYMMDD'),'B','60');\nINSERT INTO member_tbl_02 VALUES (100006,'차공단','000-0000-0000','실습용 주소',TO_DATE('20151211', 'YYYYMMDD'),'C','60');\nCREATE TABLE money_tbl_02(\n\tcustno number(6) NOT NULL,\n\tsalenol number(8) NOT NULL,\n\tpcost number(8),\n\tamount number(4),\n\tprice number(8),\n\tpcode varchar2(4),\n\tsdate date,\n\tPRIMARY KEY(salenol)\n);\nINSERT INTO money_tbl_02 VALUES (100001,2016001,500,5,2500,'A001',TO_DATE('20160101', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100001,2016002,1000,4,4000,'A002',TO_DATE('20160101', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100001,2016003,500,3,1500,'A008',TO_DATE('20160101', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100002,2016004,2000,1,2000,'A004',TO_DATE('20160102', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100002,2016005,500,1,500,'A001',TO_DATE('20160103', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100003,2016006,1500,2,3000,'A003',TO_DATE('20160103', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100004,2016007,500,2,1000,'A001',TO_DATE('20160104', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100004,2016008,300,1,300,'A005',TO_DATE('20160104', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100004,2016009,600,1,600,'A006',TO_DATE('20160104', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100004,2016010,3000,1,3000,'A007',TO_DATE('20160106', 'YYYYMMDD'));\n"
      }
    ]
  },
  "sched_20260715": {
    "title": "회원 일정 관리",
    "tables": [
      "tbl_member",
      "tbl_schedule"
    ],
    "seedFiles": [
      "WebContent/sql.sql"
    ],
    "files": [
      {
        "path": "WebContent/date.jsp",
        "text": "<%@ page contentType=\"text/html; charset=UTF-8\" %>\n<%@ include file=\"db.jsp\" %>\n<%\nString date = request.getParameter(\"do_date\");\nString member = request.getParameter(\"fk_member\");\nString memo = request.getParameter(\"do_memo\");\nif (date == null || !date.matches(\"[0-9]{8}\") || member == null || member.trim().isEmpty() || memo == null || memo.trim().isEmpty()) {\n    response.setStatus(400);\n%><p>일자(YYYYMMDD), 회원번호, 메모를 모두 입력하세요.</p><a href=\"join.jsp\">돌아가기</a><%\n} else {\n    ResultSet next = con.prepareStatement(\"SELECT NVL(MAX(pk_schedule), 0) + 1 AS n FROM tbl_schedule\").executeQuery();\n    next.next();\n    PreparedStatement ps = con.prepareStatement(\"INSERT INTO tbl_schedule (pk_schedule, do_date, do_memo, fk_member) VALUES (?, TO_DATE(?, 'YYYYMMDD'), ?, ?)\");\n    ps.setInt(1, next.getInt(\"n\"));\n    ps.setString(2, date);\n    ps.setString(3, memo.trim());\n    ps.setString(4, member.trim());\n    ps.executeUpdate();\n    ps.close(); next.close(); con.close();\n%><p>일정을 등록했습니다.</p><a href=\"datelist.jsp\">일정현황</a><%\n}\n%>\n"
      },
      {
        "path": "WebContent/datelist.jsp",
        "text": "<%@ page contentType=\"text/html; charset=UTF-8\" %>\n<!doctype html><html lang=\"ko\"><head><meta charset=\"utf-8\"></head><body><jsp:include page=\"header.jsp\"/>\n<%@ include file=\"db.jsp\" %>\n<%!\nString h(String s) {\n  return s == null ? \"\" : s.replace(\"&\",\"&amp;\").replace(\"<\",\"&lt;\").replace(\">\",\"&gt;\").replace(\"\\\"\",\"&quot;\");\n}\n%>\n<h2>일정현황</h2>\n<table border=\"1\"><thead><tr><th>번호</th><th>일자</th><th>메모</th><th>회원</th></tr></thead><tbody>\n<% ResultSet rows = con.prepareStatement(\"SELECT s.pk_schedule, TO_CHAR(s.do_date, 'YYYY-MM-DD') AS d, s.do_memo, m.name FROM tbl_schedule s JOIN tbl_member m ON s.fk_member = m.pk_member ORDER BY s.pk_schedule\").executeQuery();\nwhile (rows.next()) { %>\n<tr><td><%=rows.getInt(\"pk_schedule\")%></td><td><%=h(rows.getString(\"d\"))%></td><td><%=h(rows.getString(\"do_memo\"))%></td><td><%=h(rows.getString(\"name\"))%></td></tr>\n<% } rows.close(); con.close(); %></tbody></table><jsp:include page=\"footer.jsp\"/>\n</body></html>\n"
      },
      {
        "path": "WebContent/db.jsp",
        "text": "<%@ page import=\"java.sql.*\" %><%\nClass.forName(\"oracle.jdbc.OracleDriver\");\nConnection con = DriverManager.getConnection(\"jdbc:oracle:thin:@localhost:1521:xe\", \"\", \"\");\n%>\n"
      },
      {
        "path": "WebContent/footer.jsp",
        "text": "<%@page pageEncoding=\"UTF-8\"%><footer style=\"background-color:gray;position:fixed;bottom:0;width:100%;text-align:center;\"><h3>Copyright (C) 2025. 주식회사 OOOO Inc All Rights Reserved.</h3></footer>"
      },
      {
        "path": "WebContent/header.jsp",
        "text": "<header><h1>회원 일정 관리</h1><nav><a href=\"join.jsp\">일정등록</a> · <a href=\"member.jsp\">회원현황</a> · <a href=\"datelist.jsp\">일정현황</a> · <a href=\"index.jsp\">홈</a></nav></header>"
      },
      {
        "path": "WebContent/index.jsp",
        "text": "<%@page pageEncoding=\"UTF-8\"%><!DOCTYPE html><html><head><meta charset=\"UTF-8\"><title>일정관리</title></head><body><jsp:include page=\"header.jsp\"/>\n<h1 style=\"text-align:center;\">일정 관리 프로그램</h1>\n회원 일정 관리를 위한 데이터베이스를 구축하고 회원 일정 관리 프로그램을 작성하는 프로그램이다.<br>프로그램 작성순서<br>1. 회원테이블을 작성한다.<br>2. 일정 테이블을 작성한다.<br>3. 회원 및 일정 테이블에서 제시된 문제지의 참조데이터를 추가 생성한다.<br>4. 홈페이지 프로그램을 작성한다.<br>5. 일정등록 프로그램을 조건에 맞게 작성한다.<br>6. 회원현황, 일정현황 프로그램을 작성한다.<jsp:include page=\"footer.jsp\"/></body></html>"
      },
      {
        "path": "WebContent/join.jsp",
        "text": "<%@ page contentType=\"text/html; charset=UTF-8\" %>\n<!doctype html><html lang=\"ko\"><head><meta charset=\"utf-8\"></head><body><jsp:include page=\"header.jsp\"/>\n<h2>일정등록</h2>\n<form method=\"post\" action=\"date.jsp\">\n  <label>일정일자 <input name=\"do_date\" placeholder=\"YYYYMMDD\" inputmode=\"numeric\" pattern=\"[0-9]{8}\" required></label>\n  <label>회원번호 <input name=\"fk_member\" placeholder=\"M0001\" required></label>\n  <label>일정메모 <input name=\"do_memo\" maxlength=\"100\" required></label>\n  <button type=\"submit\">등록</button>\n</form><jsp:include page=\"footer.jsp\"/>\n</body></html>\n"
      },
      {
        "path": "WebContent/member.jsp",
        "text": "<%@ page contentType=\"text/html; charset=UTF-8\" %>\n<!doctype html><html lang=\"ko\"><head><meta charset=\"utf-8\"></head><body><jsp:include page=\"header.jsp\"/>\n<%@ include file=\"db.jsp\" %>\n<%!\nString h(String s) {\n  return s == null ? \"\" : s.replace(\"&\",\"&amp;\").replace(\"<\",\"&lt;\").replace(\">\",\"&gt;\").replace(\"\\\"\",\"&quot;\");\n}\n%>\n<h2>회원현황</h2><table border=\"1\"><thead><tr><th>번호</th><th>이름</th><th>등급</th></tr></thead><tbody>\n<% ResultSet rows = con.prepareStatement(\"SELECT pk_member, name, grade FROM tbl_member ORDER BY pk_member\").executeQuery();\nwhile (rows.next()) { %><tr><td><%=h(rows.getString(\"pk_member\"))%></td><td><%=h(rows.getString(\"name\"))%></td><td><%=h(rows.getString(\"grade\"))%></td></tr>\n<% } rows.close(); con.close(); %></tbody></table><jsp:include page=\"footer.jsp\"/>\n</body></html>\n"
      },
      {
        "path": "WebContent/sql.sql",
        "text": "CREATE TABLE tbl_member(pk_member VARCHAR2(5) NOT NULL,name VARCHAR2(20) NOT NULL,grade VARCHAR2(255),PRIMARY KEY(pk_member));\nINSERT INTO tbl_member VALUES('M0001','홍길동','의적');\nINSERT INTO tbl_member VALUES('M0002','심청','효녀');\nINSERT INTO tbl_member VALUES('M0003','세종','대왕');\nINSERT INTO tbl_member VALUES('M0004','이순신','장군');\nINSERT INTO tbl_member VALUES('M0005','장영실','과학자');\nCREATE TABLE tbl_schedule(pk_schedule NUMBER(5) NOT NULL,do_date DATE NOT NULL,do_memo VARCHAR2(100) NOT NULL,fk_member VARCHAR2(5) NOT NULL,PRIMARY KEY(pk_schedule),FOREIGN KEY(fk_member) REFERENCES tbl_member(pk_member));\nINSERT INTO tbl_schedule VALUES('1',TO_DATE('20250101', 'YYYYMMDD'),'탐관오리 찾기','M0001');\nINSERT INTO tbl_schedule VALUES('2',TO_DATE('20250201', 'YYYYMMDD'),'아버지 돌보기','M0002');\nINSERT INTO tbl_schedule VALUES('3',TO_DATE('20250301', 'YYYYMMDD'),'한글 창제','M0003');\nINSERT INTO tbl_schedule VALUES('4',TO_DATE('20250401', 'YYYYMMDD'),'거북선으로 국사 수호','M0004');\n"
      }
    ]
  },
  "shop_30213": {
    "title": "쇼핑몰 회원 관리",
    "tables": [
      "member_tbl_02",
      "money_tbl_02"
    ],
    "seedFiles": [
      "WebContent/sql.sql"
    ],
    "files": [
      {
        "path": "WebContent/check.js",
        "text": "function joinCheck(){\n\tif(document.frm.custno.value==''){\n\t\talert('회원번호가 입력되지 않았습니다.')\n\t\tdocument.frm.custno.focus();\n\t\treturn false;\n\t}\n\tif(document.frm.custname.value==''){\n\t\talert('회원성명이 입력되지 않았습니다.')\n\t\tdocument.frm.custname.focus();\n\t\treturn false;\n\t}\n\tif(document.frm.phone.value==''){\n\t\talert('전화번호가 입력되지 않았습니다.')\n\t\tdocument.frm.phone.focus();\n\t\treturn false;\n\t}\n\tif(document.frm.address.value==''){\n\t\talert('회원주소가 입력되지 않았습니다.')\n\t\tdocument.frm.address.focus();\n\t\treturn false;\n\t}\n\tif(document.frm.joindate.value==''){\n\t\talert('가입일자가 입력되지 않았습니다.')\n\t\tdocument.frm.joindate.focus();\n\t\treturn false;\n\t}\n\tif(document.frm.grade.value==''){\n\t\talert('고객등급이 입력되지 않았습니다.')\n\t\tdocument.frm.grade.focus();\n\t\treturn false;\n\t}\n\tif(document.frm.city.value==''){\n\t\talert('도시코드가 입력되지 않았습니다.')\n\t\tdocument.frm.city.focus();\n\t\treturn false;\n\t}\n\t\n\treturn true;\n}"
      },
      {
        "path": "WebContent/db.jsp",
        "text": "<%@ page import=\"java.sql.*\" %><%\nClass.forName(\"oracle.jdbc.OracleDriver\");\nConnection con = DriverManager.getConnection(\"jdbc:oracle:thin:@localhost:1521:xe\", \"\", \"\");\n%>\n"
      },
      {
        "path": "WebContent/footer.jsp",
        "text": "<%@ page language=\"java\" contentType=\"text/html; charset=UTF-8\"\n    pageEncoding=\"UTF-8\"%>\n<!DOCTYPE html>\n<html>\n<head>\n<meta charset=\"UTF-8\">\n<title>Insert title here</title>\n</head>\n<body>\n<footer style=\"background-color:yellow; text-align:center; position:fixed; bottom:0; width:100%;\">\n<h3>\nHRDKOREA Copyrightⓒ 2016 All Rights Reserved. Human Resource Development Service of Korea.\n</h3>\n</footer>\n</body>\n</html>"
      },
      {
        "path": "WebContent/header.jsp",
        "text": "<header><h1>쇼핑몰 회원관리 프로그램 v1.0</h1><nav><a href=\"join.jsp\">회원등록</a> · <a href=\"list.jsp\">회원목록</a> · <a href=\"sales.jsp\">회원매출</a> · <a href=\"index.jsp\">홈</a></nav></header>"
      },
      {
        "path": "WebContent/index.jsp",
        "text": "<%@ page language=\"java\" contentType=\"text/html; charset=UTF-8\"\n    pageEncoding=\"UTF-8\"%>\n<!DOCTYPE html>\n<html>\n<head>\n<meta charset=\"UTF-8\">\n<title>index</title>\n</head>\n<body>\n<jsp:include page=\"header.jsp\"></jsp:include>\n<h3 align=\"center\">쇼핑몰 회원관리 프로그램</h3><p>회원 등록, 목록 조회, 회원별 매출 집계를 연습하는 프로젝트입니다.</p><jsp:include page=\"footer.jsp\"></jsp:include>\n</body>\n</html>"
      },
      {
        "path": "WebContent/join.jsp",
        "text": "<%@ page language=\"java\" contentType=\"text/html; charset=UTF-8\"\n    pageEncoding=\"UTF-8\"%>\n<%@ include file=\"db.jsp\"%>\n<% request.setCharacterEncoding(\"utf-8\"); %>\n<!DOCTYPE html>\n<html>\n<head>\n<meta charset=\"UTF-8\">\n<title>회원등록</title>\n</head>\n<body>\n<script><%@ include file=\"check.js\" %></script>\n<jsp:include page=\"header.jsp\"></jsp:include>\n<h3 align=\"center\">홈쇼핑 회원 등록</h3>\n\n<form name='frm' method='post' action='joinok.jsp'>\n<table align='center' border='1'>\n\n<!-- 입력받기 -->\n<tr>\n\t<td align='center'>회원번호</td>\n\t<td><input type='text' name='custno'></td>\n</tr>\n\n<tr>\n\t<td align='center'>회원성명</td>\n\t<td><input type='text' name='custname'></td>\n</tr>\n\n<tr>\n\t<td align='center'>회원전화</td>\n\t<td><input type='text' name='phone'></td>\n</tr>\n\n<tr>\n\t<td align='center'>회원주소</td>\n\t<td><input type='text' name='address'></td>\n</tr>\n\n<tr>\n\t<td align='center'>가입일자</td>\n\t<td><input type='text' name='joindate'></td>\n</tr>\n\n<tr>\n\t<td align='center'>고객등급(A: VIP, B: 일반, C: 직원)</td>\n\t<td><input type='text' name='grade'></td>\n</tr>\n\n<tr>\n\t<td align='center'>도시코드</td>\n\t<td><input type='text' name='city'></td>\n</tr>\n\n<tr>\n\t<td colspan='2' align='center'>\n\t  <input type='submit' value='등록' onclick='return joinCheck()'>\n\t  <input type='button' value='조회' onclick=''>\n\t</td>\n</tr>\n\n</table>\n</form>\n\n<jsp:include page=\"footer.jsp\"></jsp:include>\n</body>\n</html>"
      },
      {
        "path": "WebContent/joinok.jsp",
        "text": "<%@ page language=\"java\" contentType=\"text/html; charset=UTF-8\"\n    pageEncoding=\"UTF-8\"%>\n<%@ include file=\"db.jsp\"%>\n<% request.setCharacterEncoding(\"utf-8\"); %>\n\n<%\nString custno = request.getParameter(\"custno\");\nString custname = request.getParameter(\"custname\");\nString phone = request.getParameter(\"phone\");\nString address = request.getParameter(\"address\");\nString joindate = request.getParameter(\"joindate\");\nString grade = request.getParameter(\"grade\");\nString city = request.getParameter(\"city\");\n\nString sql = \"insert into member_tbl_02 values(?,?,?,?,?,?,?)\";\n\nPreparedStatement pstmt = con.prepareStatement(sql);\n\npstmt.setString(1, custno);\npstmt.setString(2, custname);\npstmt.setString(3, phone);\npstmt.setString(4, address);\npstmt.setString(5, joindate);\npstmt.setString(6, grade);\npstmt.setString(7, city);\n\npstmt.executeUpdate();\n%>\n\n<p>회원을 등록했습니다.</p><a href=\"list.jsp\">회원목록</a>\n"
      },
      {
        "path": "WebContent/list.jsp",
        "text": "<%-- 한우소머리국밥 레시피 --%>\n<%-- 1. 한우의 머리를 정육점에서 공수한다. --%>\n<%-- 2. 뼈도 공수하여 직접 사골을 우려 국물을 만든다. --%>\n<%-- 3. 머리를 국물에 넣는다. 그러면 완성이다. --%>\n\n<%-- 대한민국의 영토는 한반도와 그 부속도서로 한다. --%>\n\n<%@ page language=\"java\" contentType=\"text/html; charset=UTF-8\"\n    pageEncoding=\"UTF-8\"%>\n<%@ include file=\"db.jsp\"%>\n<%!\nString h(String s) {\n  return s == null ? \"\" : s.replace(\"&\",\"&amp;\").replace(\"<\",\"&lt;\").replace(\">\",\"&gt;\").replace(\"\\\"\",\"&quot;\");\n}\n%>\n<% request.setCharacterEncoding(\"utf-8\"); %>\n<!DOCTYPE html>\n<html>\n<head>\n<meta charset=\"UTF-8\">\n<title>list.jsp</title>\n</head>\n<body>\n<jsp:include page=\"header.jsp\"></jsp:include>\n<h3 align=\"center\">회원목록조회</h3>\n<table align=\"center\" border=\"1\">\n\t<tr>\n\t\t<td width=\"100\">회원번호</td>\n\t\t<td width=\"100\">회원성명</td>\n\t\t<td width=\"200\">전화번호</td>\n\t\t<td width=\"200\">주소</td>\n\t\t<td width=\"100\">가입일자</td>\n\t\t<td width=\"100\">고객등급</td>\n\t\t<td width=\"100\">거주지역</td>\n\t</tr>\n\t\t<%\n\t\t\tString sql = \"select * from member_tbl_02 order by custno\";\n\t\t\tPreparedStatement pstmt = con.prepareStatement(sql);\n\t\t\tResultSet rs = pstmt.executeQuery();\n\t\t\twhile(rs.next()){\n\t\t%>\n\t<tr align=\"center\">\t\t\t\t\t\t\t<%-- 피자 시키면 오는 스파게티 마냥 꼬아진 미트 \"스파게티 코드\" --%>   \n\t\t<td> <%= h(rs.getString(\"custno\")) %></td>\n\t\t<td> <%= h(rs.getString(\"custname\")) %></td>\n\t\t<td> <%= h(rs.getString(\"phone\")) %></td>\n\t\t<td> <%= h(rs.getString(\"address\")) %></td>\n\t\t<td> <%= h(rs.getString(\"joindate\")) %></td>\n\t\t<td> <%\n\t\t\t\tString grade = rs.getString(\"grade\");\n\t\t\t\tswitch(grade){\n\t\t\t\t\t\tcase \"A\": out.print(\"VIP\"); break;\n\t\t\t\t\t\tcase \"B\": out.print(\"일반\"); break;\n\t\t\t\t\t\tcase \"C\": out.print(\"직원\"); break;\n\t\t\t\t}\n\t\t %></td>\n\t\t<td> <%= h(rs.getString(\"city\")) %> </td>\n\t</tr>\n<%\n\t}\n%>\n</table>\n\n<jsp:include page=\"footer.jsp\"></jsp:include>\n</body>\n</html>"
      },
      {
        "path": "WebContent/sales.jsp",
        "text": "<%-- 미더덕이라 부르는 것들의 상당수는 사실 오만둥이이다. --%>\n<%-- 진짜 미더덕은 꽤나 귀하고 맛있다고 한다. --%>\n<%-- 미더덕... 진정한 미더덕이 궁금하긴 하다. --%>\n\n<%@page import=\"java.text.DecimalFormat\"%>\n<%@ page language=\"java\" contentType=\"text/html; charset=UTF-8\"\n    pageEncoding=\"UTF-8\"%>\n<%@ include file=\"db.jsp\"%>\n<%!\nString h(String s) {\n  return s == null ? \"\" : s.replace(\"&\",\"&amp;\").replace(\"<\",\"&lt;\").replace(\">\",\"&gt;\").replace(\"\\\"\",\"&quot;\");\n}\n%>\n<% request.setCharacterEncoding(\"utf-8\"); %>\n<!DOCTYPE html>\n<html>\n<head>\n<meta charset=\"UTF-8\">\n<title>sales.jsp</title>\n</head>\n<body>\n<jsp:include page=\"header.jsp\"></jsp:include>\n<h3 align=\"center\">회원매출조회</h3>\n<table border=\"1\" align=\"center\">\n\t<tr align=\"center\">\n\t\t<td>회원번호</td>\n\t\t<td>회원성명</td>\n\t\t<td>고객등급</td>\n\t\t<td>매출</td>\n\t</tr>\n\t<%\n\t// me.custno 뒤에 쉼표(,)를 추가하여 ORA-00923 오류를 해결했습니다.\n\tString sql = \"select me.custno, me.custname, me.grade, sum(mo.price) as price \"\n\t\t+ \"from member_tbl_02 me \"\n\t\t+ \"join money_tbl_02 mo on me.custno = mo.custno \"\n\t\t+ \"group by me.custno, me.custname, me.grade \"\n\t\t+ \"order by price desc \";\n\t\t\n\tPreparedStatement pstmt = con.prepareStatement(sql);\n\tResultSet rs = pstmt.executeQuery();\n\tDecimalFormat df = new DecimalFormat(\"￦###,###,###\");\n\t\n\twhile(rs.next()){\n\t\tString grade = rs.getString(\"grade\");\n\t\tswitch(grade){\n\t\t\tcase \"A\": grade=\"VIP\"; break;\n\t\t\tcase \"B\": grade=\"일반\"; break;\n\t\t\tcase \"C\": grade=\"직원\"; break;\n\t\t}\n\t\tint price = rs.getInt(\"price\");\n\t%>\n\t<tr align=\"center\">\n\t\t<td><%= h(rs.getString(\"custno\")) %></td>\n\t\t<td><%= h(rs.getString(\"custname\")) %></td>\n\t\t<td><%=grade %></td>\n\t\t<td><%=df.format(price) %></td>\n\t</tr>\n\t<%\n\t}\n\t\n\t// 안전한 자원 해제 처리 (시험 감점 방지)\n\tif(rs != null) rs.close();\n\tif(pstmt != null) pstmt.close();\n\t// 미더덕과 오만둥이는 엄연히 다르다.\n\t// 오만둥이는 '오만(온갖) 곳에 다 붙어산다' 란 뜻, 미더덕은 '물에서 나는 더덕' 이라는 뜻이다.\n\t\n\t%>\n</table>\n<jsp:include page=\"footer.jsp\"></jsp:include>\n</body>\n</html>\n"
      },
      {
        "path": "WebContent/sql.sql",
        "text": "CREATE TABLE member_tbl_02(\n\tcustno number(6) NOT NULL,\n\tcustname varchar2(20),\n\tphone varchar2(13),\n\taddress varchar2(60),\n\tjoindate date,\n\tgrade char(1),\n\tcity char(2),\n\tPRIMARY KEY(custno)\n);\nINSERT INTO member_tbl_02 VALUES (100001,'김행복','000-0000-0000','실습용 주소',TO_DATE('20151202', 'YYYYMMDD'),'A','01');\nINSERT INTO member_tbl_02 VALUES (100002,'이축복','000-0000-0000','실습용 주소',TO_DATE('20151206', 'YYYYMMDD'),'B','01');\nINSERT INTO member_tbl_02 VALUES (100003,'장믿음','000-0000-0000','실습용 주소',TO_DATE('20151001', 'YYYYMMDD'),'B','30');\nINSERT INTO member_tbl_02 VALUES (100004,'최사랑','000-0000-0000','실습용 주소',TO_DATE('20151113', 'YYYYMMDD'),'A','30');\nINSERT INTO member_tbl_02 VALUES (100005,'진평화','000-0000-0000','실습용 주소',TO_DATE('20151225', 'YYYYMMDD'),'B','60');\nINSERT INTO member_tbl_02 VALUES (100006,'차공단','000-0000-0000','실습용 주소',TO_DATE('20151211', 'YYYYMMDD'),'C','60');\nCREATE TABLE money_tbl_02(\n\tcustno number(6) NOT NULL,\n\tsalenol number(8) NOT NULL,\n\tpcost number(8),\n\tamount number(4),\n\tprice number(8),\n\tpcode varchar2(4),\n\tsdate date,\n\tPRIMARY KEY(salenol)\n);\nINSERT INTO money_tbl_02 VALUES (100001,2016001,500,5,2500,'A001',TO_DATE('20160101', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100001,2016002,1000,4,4000,'A002',TO_DATE('20160101', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100001,2016003,500,3,1500,'A008',TO_DATE('20160101', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100002,2016004,2000,1,2000,'A004',TO_DATE('20160102', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100002,2016005,500,1,500,'A001',TO_DATE('20160103', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100003,2016006,1500,2,3000,'A003',TO_DATE('20160103', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100004,2016007,500,2,1000,'A001',TO_DATE('20160104', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100004,2016008,300,1,300,'A005',TO_DATE('20160104', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100004,2016009,600,1,600,'A006',TO_DATE('20160104', 'YYYYMMDD'));\nINSERT INTO money_tbl_02 VALUES (100004,2016010,3000,1,3000,'A007',TO_DATE('20160106', 'YYYYMMDD'));\n"
      }
    ]
  }
};
