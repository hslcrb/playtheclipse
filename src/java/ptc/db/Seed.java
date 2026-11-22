package ptc.db;

import java.math.BigDecimal;
import java.text.SimpleDateFormat;
import java.util.Date;

/** Creates the educational schema used by the PlayTheClipse student database. */
public final class Seed {
    private Seed() {
    }

    static Db.DateVal d(String s) {
        try {
            return new Db.DateVal(new SimpleDateFormat("yyyy-MM-dd").parse(s).getTime());
        } catch (Exception e) {
            return new Db.DateVal(new Date().getTime());
        }
    }

    static BigDecimal n(String s) {
        return new BigDecimal(s);
    }

    public static Db create() {
        Db db = new Db();

        Db.Table dept = new Db.Table("DEPT");
        dept.columns.add(col("DEPTNO", "NUMBER", 2, 0, true));
        dept.columns.add(col("DNAME", "VARCHAR2", 14, 0, false));
        dept.columns.add(col("LOC", "VARCHAR2", 13, 0, false));
        add(dept, n("10"), "ACCOUNTING", "NEW YORK");
        add(dept, n("20"), "RESEARCH", "DALLAS");
        add(dept, n("30"), "SALES", "CHICAGO");
        add(dept, n("40"), "OPERATIONS", "BOSTON");
        db.tables.put(dept.name, dept);

        Db.Table emp = new Db.Table("EMP");
        emp.columns.add(col("EMPNO", "NUMBER", 4, 0, true));
        emp.columns.add(col("ENAME", "VARCHAR2", 10, 0, false));
        emp.columns.add(col("JOB", "VARCHAR2", 9, 0, false));
        emp.columns.add(col("MGR", "NUMBER", 4, 0, false));
        emp.columns.add(col("HIREDATE", "DATE", 0, 0, false));
        emp.columns.add(col("SAL", "NUMBER", 7, 2, false));
        emp.columns.add(col("COMM", "NUMBER", 7, 2, false));
        emp.columns.add(col("DEPTNO", "NUMBER", 2, 0, false));
        add(emp, n("7369"), "SMITH", "CLERK", n("7902"), d("1980-12-17"), n("800"), null, n("20"));
        add(emp, n("7499"), "ALLEN", "SALESMAN", n("7698"), d("1981-02-20"), n("1600"), n("300"), n("30"));
        add(emp, n("7521"), "WARD", "SALESMAN", n("7698"), d("1981-02-22"), n("1250"), n("500"), n("30"));
        add(emp, n("7566"), "JONES", "MANAGER", n("7839"), d("1981-04-02"), n("2975"), null, n("20"));
        add(emp, n("7654"), "MARTIN", "SALESMAN", n("7698"), d("1981-09-28"), n("1250"), n("1400"), n("30"));
        add(emp, n("7698"), "BLAKE", "MANAGER", n("7839"), d("1981-05-01"), n("2850"), null, n("30"));
        add(emp, n("7782"), "CLARK", "MANAGER", n("7839"), d("1981-06-09"), n("2450"), null, n("10"));
        add(emp, n("7788"), "SCOTT", "ANALYST", n("7566"), d("1987-04-19"), n("3000"), null, n("20"));
        add(emp, n("7839"), "KING", "PRESIDENT", null, d("1981-11-17"), n("5000"), null, n("10"));
        add(emp, n("7844"), "TURNER", "SALESMAN", n("7698"), d("1981-09-08"), n("1500"), n("0"), n("30"));
        add(emp, n("7876"), "ADAMS", "CLERK", n("7788"), d("1987-05-23"), n("1100"), null, n("20"));
        add(emp, n("7900"), "JAMES", "CLERK", n("7698"), d("1981-12-03"), n("950"), null, n("30"));
        add(emp, n("7902"), "FORD", "ANALYST", n("7566"), d("1981-12-03"), n("3000"), null, n("20"));
        add(emp, n("7934"), "MILLER", "CLERK", n("7782"), d("1982-01-23"), n("1300"), null, n("10"));
        db.tables.put(emp.name, emp);

        Db.Table salgrade = new Db.Table("SALGRADE");
        salgrade.columns.add(col("GRADE", "NUMBER", 1, 0, false));
        salgrade.columns.add(col("LOSAL", "NUMBER", 4, 0, false));
        salgrade.columns.add(col("HISAL", "NUMBER", 4, 0, false));
        add(salgrade, n("1"), n("700"), n("1200"));
        add(salgrade, n("2"), n("1201"), n("1400"));
        add(salgrade, n("3"), n("1401"), n("2000"));
        add(salgrade, n("4"), n("2001"), n("3000"));
        add(salgrade, n("5"), n("3001"), n("9999"));
        db.tables.put(salgrade.name, salgrade);

        Db.Table student = new Db.Table("STUDENT");
        student.columns.add(col("STUDENT_NO", "VARCHAR2", 10, 0, true));
        student.columns.add(col("NAME", "VARCHAR2", 20, 0, false));
        student.columns.add(col("DEPT", "VARCHAR2", 20, 0, false));
        student.columns.add(col("GRADE", "NUMBER", 1, 0, false));
        student.columns.add(col("BIRTH", "DATE", 0, 0, false));
        student.columns.add(col("PHONE", "VARCHAR2", 20, 0, false));
        student.columns.add(col("ADDR", "VARCHAR2", 60, 0, false));
        add(student, "2024001", "김민준", "빅데이터정보과", n("3"), d("2005-03-11"), "010-2345-1101", "서울특별시 종로구");
        add(student, "2024002", "이서연", "빅데이터정보과", n("3"), d("2005-07-22"), "010-2345-1102", "경기도 수원시 권선구");
        add(student, "2024003", "박도윤", "소프트웨어과", n("2"), d("2006-01-05"), "010-2345-1103", "인천광역시 남동구");
        add(student, "2024004", "최지우", "정보보안과", n("3"), d("2005-11-30"), "010-2345-1104", "부산광역시 해운대구");
        add(student, "2024005", "정하준", "빅데이터정보과", n("1"), d("2007-04-17"), "010-2345-1105", "대전광역시 유성구");
        add(student, "2024006", "강수아", "소프트웨어과", n("2"), d("2006-09-09"), "010-2345-1106", "대구광역시 수성구");
        add(student, "2024007", "조은우", "정보보안과", n("1"), d("2007-12-01"), "010-2345-1107", "광주광역시 서구");
        add(student, "2024008", "윤서준", "게임콘텐츠과", n("3"), d("2005-05-25"), "010-2345-1108", "경기도 성남시 분당구");
        add(student, "2024009", "임채원", "빅데이터정보과", n("2"), d("2006-06-14"), "010-2345-1109", "울산광역시 남구");
        add(student, "2024010", "한지민", "게임콘텐츠과", n("1"), d("2007-02-28"), "010-2345-1110", "충청북도 청주시");
        db.tables.put(student.name, student);

        Db.Table course = new Db.Table("COURSE");
        course.columns.add(col("COURSE_NO", "VARCHAR2", 10, 0, true));
        course.columns.add(col("TITLE", "VARCHAR2", 60, 0, false));
        course.columns.add(col("CREDIT", "NUMBER", 1, 0, false));
        course.columns.add(col("PROF", "VARCHAR2", 20, 0, false));
        course.columns.add(col("CAPACITY", "NUMBER", 3, 0, false));
        add(course, "C101", "데이터베이스실무", n("3"), "정은택", n("30"));
        add(course, "C102", "자바프로그래밍", n("3"), "서미정", n("32"));
        add(course, "C103", "웹서버구축", n("2"), "김태현", n("28"));
        add(course, "C104", "파이썬데이터분석", n("3"), "이현주", n("30"));
        add(course, "C105", "정보보안개론", n("2"), "박성훈", n("26"));
        add(course, "C106", "SQL활용", n("2"), "정은택", n("34"));
        db.tables.put(course.name, course);

        Db.Table enroll = new Db.Table("ENROLL");
        enroll.columns.add(col("ENROLL_NO", "NUMBER", 6, 0, true));
        enroll.columns.add(col("STUDENT_NO", "VARCHAR2", 10, 0, false));
        enroll.columns.add(col("COURSE_NO", "VARCHAR2", 10, 0, false));
        enroll.columns.add(col("ENROLL_DATE", "DATE", 0, 0, false));
        enroll.columns.add(col("SCORE", "NUMBER", 5, 1, false));
        enroll.columns.add(col("STAT", "VARCHAR2", 10, 0, false));
        add(enroll, n("1"), "2024001", "C101", d("2026-03-02"), n("92.5"), "이수");
        add(enroll, n("2"), "2024001", "C102", d("2026-03-02"), n("88.0"), "이수");
        add(enroll, n("3"), "2024002", "C101", d("2026-03-03"), n("95.0"), "이수");
        add(enroll, n("4"), "2024002", "C106", d("2026-03-03"), n("90.0"), "이수");
        add(enroll, n("5"), "2024003", "C102", d("2026-03-04"), n("76.5"), "이수");
        add(enroll, n("6"), "2024004", "C105", d("2026-03-04"), n("86.0"), "이수");
        add(enroll, n("7"), "2024004", "C103", d("2026-03-05"), n("91.0"), "이수");
        add(enroll, n("8"), "2024005", "C104", d("2026-03-05"), null, "수강");
        add(enroll, n("9"), "2024006", "C102", d("2026-03-06"), n("81.0"), "이수");
        add(enroll, n("10"), "2024006", "C106", d("2026-03-06"), n("79.0"), "이수");
        add(enroll, n("11"), "2024008", "C103", d("2026-03-09"), n("84.5"), "이수");
        add(enroll, n("12"), "2024009", "C101", d("2026-03-09"), n("89.5"), "이수");
        add(enroll, n("13"), "2024010", "C105", d("2026-03-10"), null, "수강");
        add(enroll, n("14"), "2024001", "C105", d("2026-03-10"), n("93.0"), "이수");
        add(enroll, n("15"), "2024002", "C104", d("2026-03-11"), n("97.0"), "이수");
        db.tables.put(enroll.name, enroll);

        Db.Sequence s1 = new Db.Sequence("SEQ_ENROLL_NO");
        s1.next = n("16");
        db.sequences.put(s1.name, s1);
        Db.Sequence s2 = new Db.Sequence("SEQ_STUDENT");
        s2.next = n("2024011");
        db.sequences.put(s2.name, s2);

        return db;
    }

    private static Db.Column col(String name, String type, int len, int scale, boolean pk) {
        Db.Column c = new Db.Column(name, type);
        if ("VARCHAR2".equals(type)) {
            c.length = len;
        } else if ("NUMBER".equals(type)) {
            c.precision = Integer.valueOf(len);
            c.scale = Integer.valueOf(scale);
        }
        c.notNull = pk;
        c.primaryKey = pk;
        return c;
    }

    private static void add(Db.Table t, Object... vals) {
        t.rows.add(vals);
    }
}
