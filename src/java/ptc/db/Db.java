package ptc.db;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import ptc.util.Json;

/**
 * The educational Oracle compatible database used by PlayTheClipse. The whole
 * engine lives on the client side and keeps its state in the CheerpJ in browser
 * file system, so the SQL Scrapbook and Java JDBC programs share one database.
 */
public final class Db {
    public final Map<String, Table> tables = new LinkedHashMap<String, Table>();
    public final Map<String, Sequence> sequences = new LinkedHashMap<String, Sequence>();

    public static final class Column {
        public String name;
        public String type;      // VARCHAR2, NUMBER, DATE, CHAR, CLOB
        public int length;
        public Integer precision;
        public Integer scale;
        public boolean notNull;
        public boolean primaryKey;

        public Column(String name, String type) {
            this.name = name.toUpperCase();
            this.type = type.toUpperCase();
        }

        public Column copy() {
            Column c = new Column(name, type);
            c.length = length;
            c.precision = precision;
            c.scale = scale;
            c.notNull = notNull;
            c.primaryKey = primaryKey;
            return c;
        }

        public String describe() {
            StringBuilder b = new StringBuilder(type);
            if ("VARCHAR2".equals(type) || "CHAR".equals(type)) {
                b.append('(').append(length).append(')');
            } else if ("NUMBER".equals(type) && precision != null) {
                b.append('(').append(precision);
                if (scale != null) {
                    b.append(',').append(scale);
                }
                b.append(')');
            }
            return b.toString();
        }
    }

    public static final class Table {
        public String name;
        public final List<Column> columns = new ArrayList<Column>();
        public final List<Object[]> rows = new ArrayList<Object[]>();

        public Table(String name) {
            this.name = name.toUpperCase();
        }

        public Column column(String n) {
            for (Column c : columns) {
                if (c.name.equalsIgnoreCase(n)) {
                    return c;
                }
            }
            return null;
        }

        public int indexOf(String n) {
            for (int i = 0; i < columns.size(); i++) {
                if (columns.get(i).name.equalsIgnoreCase(n)) {
                    return i;
                }
            }
            return -1;
        }
    }

    public static final class Sequence {
        public String name;
        public BigDecimal next = BigDecimal.ONE;
        public BigDecimal increment = BigDecimal.ONE;
        public BigDecimal current;

        public Sequence(String name) {
            this.name = name.toUpperCase();
        }
    }

    /** Oracle DATE value, kept with millisecond precision. */
    public static final class DateVal implements Comparable<DateVal> {
        public final long millis;

        public DateVal(long millis) {
            this.millis = millis;
        }

        public String format(String pattern) {
            String p = pattern == null || pattern.length() == 0 ? "YYYY-MM-DD HH24:MI:SS" : pattern;
            String javaPattern = oracleDateFormat(p);
            try {
                return new SimpleDateFormat(javaPattern).format(new Date(millis));
            } catch (RuntimeException e) {
                return toString();
            }
        }

        public String toString() {
            return format("YYYY-MM-DD HH24:MI:SS");
        }

        public int compareTo(DateVal o) {
            return Long.compare(millis, o.millis);
        }

        public boolean equals(Object o) {
            return o instanceof DateVal && ((DateVal) o).millis == millis;
        }

        public int hashCode() {
            return (int) (millis ^ (millis >>> 32));
        }
    }

    public static String oracleDateFormat(String p) {
        // Ordered by length so longer tokens win.
        String[] ora = {"YYYY", "YYY", "YY", "MM", "MONTH", "MON", "DD", "DY", "DAY", "HH24", "HH12", "HH", "MI", "SS", "AM", "PM", "FF"};
        String[] jf = {"yyyy", "yyyy", "yy", "MM", "MMMM", "MMM", "dd", "EEE", "EEEE", "HH", "hh", "hh", "mm", "ss", "a", "a", "SSS"};
        String s = p.toUpperCase();
        StringBuilder out = new StringBuilder();
        int i = 0;
        while (i < s.length()) {
            boolean matched = false;
            for (int k = 0; k < ora.length; k++) {
                if (s.startsWith(ora[k], i)) {
                    out.append(jf[k]);
                    i += ora[k].length();
                    matched = true;
                    break;
                }
            }
            if (!matched) {
                char c = p.charAt(i);
                if (Character.isLetter(c)) {
                    out.append('\'').append(c).append('\'');
                } else {
                    out.append(c);
                }
                i++;
            }
        }
        return out.toString();
    }

    public Table table(String name) {
        Table t = tables.get(name.toUpperCase());
        if (t != null) {
            return t;
        }
        int dot = name.lastIndexOf('.');
        if (dot >= 0) {
            return tables.get(name.substring(dot + 1).toUpperCase());
        }
        return null;
    }

    public static final class Result {
        public final List<String> columns = new ArrayList<String>();
        public final List<String> types = new ArrayList<String>();
        public final List<Object[]> rows = new ArrayList<Object[]>();
        public int updateCount = -1;
        public String message;
        public long elapsedMs;

        public String toJson() {
            Map<String, Object> m = new LinkedHashMap<String, Object>();
            m.put("ok", Boolean.TRUE);
            m.put("columns", columns);
            m.put("types", types);
            List<Object> data = new ArrayList<Object>();
            for (Object[] r : rows) {
                List<Object> row = new ArrayList<Object>();
                for (Object v : r) {
                    row.add(plain(v));
                }
                data.add(row);
            }
            m.put("rows", data);
            m.put("updateCount", Long.valueOf(updateCount));
            m.put("message", message);
            m.put("elapsedMs", Long.valueOf(elapsedMs));
            return Json.write(m);
        }

        public static Object plain(Object v) {
            if (v == null) {
                return null;
            }
            if (v instanceof BigDecimal) {
                BigDecimal b = (BigDecimal) v;
                if (b.scale() <= 0) {
                    return Long.valueOf(b.longValue());
                }
                return Double.valueOf(b.doubleValue());
            }
            if (v instanceof DateVal) {
                return ((DateVal) v).toString();
            }
            if (v instanceof Boolean || v instanceof String || v instanceof Number) {
                return v;
            }
            return v.toString();
        }
    }

    // ---------------------------------------------------------------- persist

    public String toJson() {
        Map<String, Object> root = new LinkedHashMap<String, Object>();
        List<Object> ts = new ArrayList<Object>();
        for (Table t : tables.values()) {
            Map<String, Object> tm = new LinkedHashMap<String, Object>();
            tm.put("name", t.name);
            List<Object> cols = new ArrayList<Object>();
            for (Column c : t.columns) {
                Map<String, Object> cm = new LinkedHashMap<String, Object>();
                cm.put("name", c.name);
                cm.put("type", c.type);
                cm.put("length", Long.valueOf(c.length));
                cm.put("precision", c.precision == null ? null : Long.valueOf(c.precision.longValue()));
                cm.put("scale", c.scale == null ? null : Long.valueOf(c.scale.longValue()));
                cm.put("notNull", Boolean.valueOf(c.notNull));
                cm.put("primaryKey", Boolean.valueOf(c.primaryKey));
                cols.add(cm);
            }
            tm.put("columns", cols);
            List<Object> rows = new ArrayList<Object>();
            for (Object[] r : t.rows) {
                List<Object> row = new ArrayList<Object>();
                for (int i = 0; i < t.columns.size(); i++) {
                    row.add(encode(t.columns.get(i), r[i]));
                }
                rows.add(row);
            }
            tm.put("rows", rows);
            ts.add(tm);
        }
        root.put("tables", ts);
        List<Object> ss = new ArrayList<Object>();
        for (Sequence s : sequences.values()) {
            Map<String, Object> sm = new LinkedHashMap<String, Object>();
            sm.put("name", s.name);
            sm.put("next", s.next.toPlainString());
            sm.put("increment", s.increment.toPlainString());
            sm.put("current", s.current == null ? null : s.current.toPlainString());
            ss.add(sm);
        }
        root.put("sequences", ss);
        return Json.write(root);
    }

    private static Object encode(Column c, Object v) {
        if (v == null) {
            return null;
        }
        if (v instanceof BigDecimal) {
            return "N:" + ((BigDecimal) v).toPlainString();
        }
        if (v instanceof DateVal) {
            return "D:" + ((DateVal) v).millis;
        }
        return String.valueOf(v);
    }

    private static Object decode(Column c, Object v) {
        if (v == null) {
            return null;
        }
        String s = String.valueOf(v);
        if (s.startsWith("N:")) {
            return new BigDecimal(s.substring(2));
        }
        if (s.startsWith("D:")) {
            return new DateVal(Long.parseLong(s.substring(2)));
        }
        return s;
    }

    @SuppressWarnings("unchecked")
    public static Db fromJson(String text) {
        Db db = new Db();
        if (text == null || text.trim().length() == 0) {
            return db;
        }
        Map<String, Object> root = Json.parseObject(text);
        Object tobjs = root.get("tables");
        if (tobjs instanceof List) {
            for (Object o : (List<Object>) tobjs) {
                Map<String, Object> tm = (Map<String, Object>) o;
                Table t = new Table(Json.str(tm, "name", "T"));
                for (Object co : (List<Object>) tm.get("columns")) {
                    Map<String, Object> cm = (Map<String, Object>) co;
                    Column c = new Column(Json.str(cm, "name", "C"), Json.str(cm, "type", "VARCHAR2"));
                    c.length = Json.integer(cm, "length", 0);
                    if (cm.get("precision") != null) {
                        c.precision = Integer.valueOf(Json.integer(cm, "precision", 0));
                    }
                    if (cm.get("scale") != null) {
                        c.scale = Integer.valueOf(Json.integer(cm, "scale", 0));
                    }
                    c.notNull = Boolean.TRUE.equals(cm.get("notNull"));
                    c.primaryKey = Boolean.TRUE.equals(cm.get("primaryKey"));
                    t.columns.add(c);
                }
                for (Object ro : (List<Object>) tm.get("rows")) {
                    List<Object> row = (List<Object>) ro;
                    Object[] vals = new Object[t.columns.size()];
                    for (int i = 0; i < vals.length && i < row.size(); i++) {
                        vals[i] = decode(t.columns.get(i), row.get(i));
                    }
                    t.rows.add(vals);
                }
                db.tables.put(t.name, t);
            }
        }
        Object sobjs = root.get("sequences");
        if (sobjs instanceof List) {
            for (Object o : (List<Object>) sobjs) {
                Map<String, Object> sm = (Map<String, Object>) o;
                Sequence s = new Sequence(Json.str(sm, "name", "SEQ"));
                s.next = new BigDecimal(Json.str(sm, "next", "1"));
                s.increment = new BigDecimal(Json.str(sm, "increment", "1"));
                String cur = Json.str(sm, "current", null);
                if (cur != null) {
                    s.current = new BigDecimal(cur);
                }
                db.sequences.put(s.name, s);
            }
        }
        return db;
    }

    public static BigDecimal number(Object v) {
        if (v == null) {
            return null;
        }
        if (v instanceof BigDecimal) {
            return (BigDecimal) v;
        }
        if (v instanceof Number) {
            if (v instanceof Double || v instanceof Float) {
                return BigDecimal.valueOf(((Number) v).doubleValue());
            }
            return BigDecimal.valueOf(((Number) v).longValue());
        }
        try {
            return new BigDecimal(String.valueOf(v).trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }

    public static String text(Object v) {
        if (v == null) {
            return null;
        }
        if (v instanceof BigDecimal) {
            BigDecimal b = (BigDecimal) v;
            BigDecimal s = b.stripTrailingZeros();
            if (s.scale() <= 0) {
                return s.toBigInteger().toString();
            }
            return s.toPlainString();
        }
        return String.valueOf(v);
    }

    public static BigDecimal scaled(BigDecimal v, Integer scale) {
        if (v == null || scale == null) {
            return v;
        }
        return v.setScale(scale.intValue(), RoundingMode.HALF_UP);
    }
}
