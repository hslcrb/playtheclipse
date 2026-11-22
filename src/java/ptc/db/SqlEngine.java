package ptc.db;

import java.math.BigDecimal;
import java.math.MathContext;
import java.math.RoundingMode;
import java.text.ParseException;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

/**
 * Oracle style SQL front end for the client side student database. Supports the
 * statement set taught in database courses (DDL, DML, SELECT with joins, group
 * functions, Oracle built in functions, sequences and ROWNUM).
 */
public final class SqlEngine {

    public static final class SqlException extends RuntimeException {
        public final String code;

        public SqlException(String code, String message) {
            super(code + ": " + message);
            this.code = code;
        }
    }

    public Db.Result execute(Db db, String sql) {
        long start = System.currentTimeMillis();
        Db.Result r = new Db.Result();
        String text = stripComments(sql).trim();
        if (text.endsWith(";")) {
            text = text.substring(0, text.length() - 1).trim();
        }
        if (text.length() == 0) {
            throw new SqlException("ORA-00900", "invalid SQL statement");
        }
        Lexer lex = new Lexer(text);
        List<Token> toks = lex.all();
        Parser p = new Parser(db, toks);
        p.statement(r);
        r.elapsedMs = System.currentTimeMillis() - start;
        return r;
    }

    public static String stripComments(String s) {
        StringBuilder b = new StringBuilder(s.length());
        boolean inS = false;
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (inS) {
                b.append(c);
                if (c == '\'') {
                    inS = false;
                }
                continue;
            }
            if (c == '\'') {
                inS = true;
                b.append(c);
                continue;
            }
            if (c == '-' && i + 1 < s.length() && s.charAt(i + 1) == '-') {
                while (i < s.length() && s.charAt(i) != '\n') {
                    i++;
                }
                b.append(' ');
                continue;
            }
            if (c == '/' && i + 1 < s.length() && s.charAt(i + 1) == '*') {
                i += 2;
                while (i + 1 < s.length() && !(s.charAt(i) == '*' && s.charAt(i + 1) == '/')) {
                    i++;
                }
                i++;
                b.append(' ');
                continue;
            }
            b.append(c);
        }
        return b.toString();
    }

    // ------------------------------------------------------------------ lexer

    static final int T_IDENT = 1, T_NUM = 2, T_STR = 3, T_PUNCT = 4, T_END = 5;

    static final class Token {
        final int type;
        final String text;
        final int pos;

        Token(int type, String text, int pos) {
            this.type = type;
            this.text = text;
            this.pos = pos;
        }

        public String toString() {
            return text;
        }
    }

    static final class Lexer {
        private final String s;
        private int i;

        Lexer(String s) {
            this.s = s;
        }

        List<Token> all() {
            List<Token> out = new ArrayList<Token>();
            while (true) {
                while (i < s.length() && Character.isWhitespace(s.charAt(i))) {
                    i++;
                }
                if (i >= s.length()) {
                    out.add(new Token(T_END, "", i));
                    return out;
                }
                char c = s.charAt(i);
                int start = i;
                if (Character.isLetter(c) || c == '_' || c == '$' || c == '#') {
                    while (i < s.length() && (Character.isLetterOrDigit(s.charAt(i)) || s.charAt(i) == '_' || s.charAt(i) == '$' || s.charAt(i) == '#')) {
                        i++;
                    }
                    out.add(new Token(T_IDENT, s.substring(start, i), start));
                } else if (Character.isDigit(c) || (c == '.' && i + 1 < s.length() && Character.isDigit(s.charAt(i + 1)))) {
                    while (i < s.length() && (Character.isDigit(s.charAt(i)) || s.charAt(i) == '.')) {
                        i++;
                    }
                    if (i < s.length() && (s.charAt(i) == 'e' || s.charAt(i) == 'E')) {
                        i++;
                        if (i < s.length() && (s.charAt(i) == '+' || s.charAt(i) == '-')) {
                            i++;
                        }
                        while (i < s.length() && Character.isDigit(s.charAt(i))) {
                            i++;
                        }
                    }
                    out.add(new Token(T_NUM, s.substring(start, i), start));
                } else if (c == '\'') {
                    i++;
                    StringBuilder b = new StringBuilder();
                    while (i < s.length()) {
                        char d = s.charAt(i);
                        if (d == '\'') {
                            if (i + 1 < s.length() && s.charAt(i + 1) == '\'') {
                                b.append('\'');
                                i += 2;
                                continue;
                            }
                            i++;
                            break;
                        }
                        b.append(d);
                        i++;
                    }
                    out.add(new Token(T_STR, b.toString(), start));
                } else if (c == '"') {
                    i++;
                    StringBuilder b = new StringBuilder();
                    while (i < s.length() && s.charAt(i) != '"') {
                        b.append(s.charAt(i));
                        i++;
                    }
                    i++;
                    out.add(new Token(T_IDENT, b.toString(), start));
                } else {
                    String two = i + 1 < s.length() ? s.substring(i, i + 2) : "";
                    if (two.equals("<=") || two.equals(">=") || two.equals("<>") || two.equals("!=") || two.equals("||") || two.equals(":=") || two.equals("=>")) {
                        out.add(new Token(T_PUNCT, two, start));
                        i += 2;
                    } else {
                        out.add(new Token(T_PUNCT, String.valueOf(c), start));
                        i++;
                    }
                }
            }
        }
    }

    // ----------------------------------------------------------------- parser

    interface Node {
        Object eval(Ctx c);
    }

    static final class Ctx {
        final Map<String, Object> vals = new LinkedHashMap<String, Object>();
        List<Object> group;
        Ctx outer;

        Object get(String n) {
            String k = n.toLowerCase(Locale.ROOT);
            if (vals.containsKey(k)) {
                return vals.get(k);
            }
            if (k.indexOf('.') < 0) {
                for (Map.Entry<String, Object> e : vals.entrySet()) {
                    int dot = e.getKey().lastIndexOf('.');
                    if (dot >= 0 && e.getKey().substring(dot + 1).equals(k)) {
                        return e.getValue();
                    }
                }
            }
            if (outer != null) {
                return outer.get(n);
            }
            return null;
        }

        boolean has(String n) {
            String k = n.toLowerCase(Locale.ROOT);
            if (vals.containsKey(k)) {
                return true;
            }
            if (k.indexOf('.') < 0) {
                for (String key : vals.keySet()) {
                    int dot = key.lastIndexOf('.');
                    if (dot >= 0 && key.substring(dot + 1).equals(k)) {
                        return true;
                    }
                }
            }
            return false;
        }
    }

    static final class Lit implements Node {
        final Object v;

        Lit(Object v) {
            this.v = v;
        }

        public Object eval(Ctx c) {
            return v;
        }
    }

    static final class ColRef implements Node {
        final String name;

        ColRef(String name) {
            this.name = name;
        }

        public Object eval(Ctx c) {
            return c.get(name);
        }
    }

    static final class SeqRef implements Node {
        final String seq;
        final boolean next;

        SeqRef(String seq, boolean next) {
            this.seq = seq;
            this.next = next;
        }

        public Object eval(Ctx c) {
            Db db = current;
            Db.Sequence s = db.sequences.get(seq.toUpperCase());
            if (s == null) {
                throw new SqlException("ORA-02289", "sequence " + seq.toUpperCase() + " does not exist");
            }
            if (next) {
                s.current = s.next;
                s.next = s.next.add(s.increment);
            }
            if (s.current == null) {
                throw new SqlException("ORA-08002", "sequence " + s.name + ".CURRVAL is not yet defined in this session");
            }
            return s.current;
        }
    }

    static final class BinOp implements Node {
        final String op;
        final Node l;
        final Node r;

        BinOp(String op, Node l, Node r) {
            this.op = op;
            this.l = l;
            this.r = r;
        }

        public Object eval(Ctx c) {
            Object a = l.eval(c);
            Object b = r.eval(c);
            String o = op.toLowerCase(Locale.ROOT);
            if (o.equals("and")) {
                return Boolean.valueOf(truth(a) && truth(b));
            }
            if (o.equals("or")) {
                return Boolean.valueOf(truth(a) || truth(b));
            }
            if (o.equals("||")) {
                if (a == null) {
                    return b == null ? null : Db.text(b);
                }
                return Db.text(a) + (b == null ? "" : Db.text(b));
            }
            if (o.equals("+") || o.equals("-") || o.equals("*") || o.equals("/")) {
                if (a == null || b == null) {
                    return null;
                }
                if (a instanceof Db.DateVal || b instanceof Db.DateVal) {
                    return dateMath(o, a, b);
                }
                BigDecimal x = Db.number(a);
                BigDecimal y = Db.number(b);
                if (x == null || y == null) {
                    throw new SqlException("ORA-01722", "invalid number");
                }
                if (o.equals("+")) {
                    return x.add(y);
                }
                if (o.equals("-")) {
                    return x.subtract(y);
                }
                if (o.equals("*")) {
                    return x.multiply(y);
                }
                if (y.signum() == 0) {
                    throw new SqlException("ORA-01476", "divisor is equal to zero");
                }
                return x.divide(y, 10, RoundingMode.HALF_UP).stripTrailingZeros();
            }
            boolean cmp;
            Integer c1 = compare(a, b);
            if (c1 == null) {
                return null;
            }
            int k = c1.intValue();
            if (o.equals("=")) {
                cmp = k == 0;
            } else if (o.equals("<>") || o.equals("!=")) {
                cmp = k != 0;
            } else if (o.equals("<")) {
                cmp = k < 0;
            } else if (o.equals(">")) {
                cmp = k > 0;
            } else if (o.equals("<=")) {
                cmp = k <= 0;
            } else if (o.equals(">=")) {
                cmp = k >= 0;
            } else if (o.equals("is")) {
                cmp = k == 0;
            } else {
                throw new SqlException("ORA-00920", "invalid relational operator");
            }
            return Boolean.valueOf(cmp);
        }

        private Object dateMath(String o, Object a, Object b) {
            Db.DateVal da = a instanceof Db.DateVal ? (Db.DateVal) a : null;
            Db.DateVal dbv = b instanceof Db.DateVal ? (Db.DateVal) b : null;
            if (da != null && dbv != null) {
                if (o.equals("-")) {
                    return BigDecimal.valueOf((da.millis - dbv.millis) / 86400000.0);
                }
                throw new SqlException("ORA-00975", "date + date not allowed");
            }
            Db.DateVal d = da != null ? da : dbv;
            BigDecimal n = Db.number(da != null ? b : a);
            if (n == null) {
                throw new SqlException("ORA-01722", "invalid number");
            }
            double days = n.doubleValue();
            if (o.equals("-") && da != null) {
                days = -days;
            }
            if (o.equals("*") || o.equals("/")) {
                throw new SqlException("ORA-00975", "date arithmetic not allowed here");
            }
            return new Db.DateVal(d.millis + Math.round(days * 86400000L));
        }
    }

    static boolean truth(Object v) {
        if (v == null) {
            return false;
        }
        if (v instanceof Boolean) {
            return ((Boolean) v).booleanValue();
        }
        if (v instanceof BigDecimal) {
            return ((BigDecimal) v).signum() != 0;
        }
        String s = String.valueOf(v).trim().toLowerCase(Locale.ROOT);
        return s.equals("true") || s.equals("y") || s.equals("1");
    }

    static Integer compare(Object a, Object b) {
        if (a == null || b == null) {
            return null;
        }
        BigDecimal na = Db.number(a);
        BigDecimal nb = Db.number(b);
        if (na != null && nb != null && !(a instanceof String) && !(b instanceof String)) {
            return Integer.valueOf(na.compareTo(nb));
        }
        Db.DateVal da = asDate(a);
        Db.DateVal db = asDate(b);
        if (da != null && db != null) {
            return Integer.valueOf(da.compareTo(db));
        }
        if (na != null && nb != null) {
            return Integer.valueOf(na.compareTo(nb));
        }
        return Integer.valueOf(Db.text(a).compareToIgnoreCase(Db.text(b)));
    }

    public static Db.DateVal asDate(Object v) {
        if (v instanceof Db.DateVal) {
            return (Db.DateVal) v;
        }
        if (v instanceof String) {
            String s = ((String) v).trim();
            String[] pats = {"yyyy-MM-dd HH:mm:ss", "yyyy-MM-dd", "yyyy/MM/dd", "yyyyMMdd", "yy/MM/dd", "MM/dd/yyyy"};
            for (String p : pats) {
                try {
                    SimpleDateFormat f = new SimpleDateFormat(p);
                    f.setLenient(false);
                    Date d = f.parse(s);
                    return new Db.DateVal(d.getTime());
                } catch (ParseException ignored) {
                    // try next pattern
                }
            }
        }
        return null;
    }

    static final class Func implements Node {
        final String name;
        final List<Node> args;
        final boolean star;

        Func(String name, List<Node> args, boolean star) {
            this.name = name.toLowerCase(Locale.ROOT);
            this.args = args;
            this.star = star;
        }

        boolean aggregate() {
            return name.equals("count") || name.equals("sum") || name.equals("avg") || name.equals("min") || name.equals("max")
                || name.equals("stddev") || name.equals("variance");
        }

        public Object eval(Ctx c) {
            if (aggregate()) {
                List<Object> group = c.group;
                if (group == null) {
                    throw new SqlException("ORA-00937", "not a single-group group function");
                }
                if (name.equals("count")) {
                    if (star) {
                        return BigDecimal.valueOf(group.size());
                    }
                    int n = 0;
                    for (Object row : group) {
                        @SuppressWarnings("unchecked")
                        Ctx rc = (Ctx) row;
                        if (args.get(0).eval(rc) != null) {
                            n++;
                        }
                    }
                    return BigDecimal.valueOf(n);
                }
                List<BigDecimal> nums = new ArrayList<BigDecimal>();
                List<Object> all = new ArrayList<Object>();
                for (Object row : group) {
                    @SuppressWarnings("unchecked")
                    Ctx rc = (Ctx) row;
                    Object v = args.get(0).eval(rc);
                    if (v != null) {
                        all.add(v);
                        BigDecimal n = Db.number(v);
                        if (n != null) {
                            nums.add(n);
                        }
                    }
                }
                if (name.equals("min") || name.equals("max")) {
                    Object best = null;
                    for (Object v : all) {
                        if (best == null) {
                            best = v;
                        } else {
                            Integer k = compare(v, best);
                            if (k != null && ((name.equals("min") && k.intValue() < 0) || (name.equals("max") && k.intValue() > 0))) {
                                best = v;
                            }
                        }
                    }
                    return best;
                }
                if (nums.isEmpty()) {
                    return null;
                }
                BigDecimal sum = BigDecimal.ZERO;
                for (BigDecimal n : nums) {
                    sum = sum.add(n);
                }
                if (name.equals("sum")) {
                    return sum;
                }
                if (name.equals("avg")) {
                    return sum.divide(BigDecimal.valueOf(nums.size()), 6, RoundingMode.HALF_UP).stripTrailingZeros();
                }
                BigDecimal mean = sum.divide(BigDecimal.valueOf(nums.size()), 10, RoundingMode.HALF_UP);
                BigDecimal acc = BigDecimal.ZERO;
                for (BigDecimal n : nums) {
                    BigDecimal d = n.subtract(mean);
                    acc = acc.add(d.multiply(d));
                }
                BigDecimal var = acc.divide(BigDecimal.valueOf(nums.size()), 10, RoundingMode.HALF_UP);
                return name.equals("variance") ? var : var.sqrt(new MathContext(10));
            }
            Object[] a = new Object[args.size()];
            for (int i = 0; i < a.length; i++) {
                a[i] = args.get(i).eval(c);
            }
            return Functions.call(name, a);
        }
    }

    static final class Neg implements Node {
        final Node n;

        Neg(Node n) {
            this.n = n;
        }

        public Object eval(Ctx c) {
            Object v = n.eval(c);
            if (v == null) {
                return null;
            }
            BigDecimal b = Db.number(v);
            if (b == null) {
                throw new SqlException("ORA-01722", "invalid number");
            }
            return b.negate();
        }
    }

    static final class IsNull implements Node {
        final Node n;
        final boolean not;

        IsNull(Node n, boolean not) {
            this.n = n;
            this.not = not;
        }

        public Object eval(Ctx c) {
            boolean isnull = n.eval(c) == null;
            return Boolean.valueOf(not ? !isnull : isnull);
        }
    }

    static final class InList implements Node {
        final Node left;
        final List<Node> items;
        final Node subquery;
        final boolean not;

        InList(Node left, List<Node> items, Node subquery, boolean not) {
            this.left = left;
            this.items = items;
            this.subquery = subquery;
            this.not = not;
        }

        public Object eval(Ctx c) {
            Object v = left.eval(c);
            if (v == null) {
                return null;
            }
            boolean found = false;
            if (items != null) {
                for (Node n : items) {
                    Integer k = compare(v, n.eval(c));
                    if (k != null && k.intValue() == 0) {
                        found = true;
                        break;
                    }
                }
            }
            return Boolean.valueOf(not ? !found : found);
        }
    }

    static final class Like implements Node {
        final Node left;
        final Node pattern;
        final boolean not;

        Like(Node left, Node pattern, boolean not) {
            this.left = left;
            this.pattern = pattern;
            this.not = not;
        }

        public Object eval(Ctx c) {
            Object v = left.eval(c);
            Object p = pattern.eval(c);
            if (v == null || p == null) {
                return null;
            }
            boolean m = like(Db.text(v), Db.text(p));
            return Boolean.valueOf(not ? !m : m);
        }

        static boolean like(String s, String p) {
            StringBuilder re = new StringBuilder();
            for (int i = 0; i < p.length(); i++) {
                char ch = p.charAt(i);
                if (ch == '%') {
                    re.append(".*");
                } else if (ch == '_') {
                    re.append('.');
                } else {
                    re.append(java.util.regex.Pattern.quote(String.valueOf(ch)));
                }
            }
            return s.matches("(?is)" + re.toString());
        }
    }

    static final class Between implements Node {
        final Node v;
        final Node lo;
        final Node hi;
        final boolean not;

        Between(Node v, Node lo, Node hi, boolean not) {
            this.v = v;
            this.lo = lo;
            this.hi = hi;
            this.not = not;
        }

        public Object eval(Ctx c) {
            Object x = v.eval(c);
            Integer a = compare(x, lo.eval(c));
            Integer b = compare(x, hi.eval(c));
            if (a == null || b == null) {
                return null;
            }
            boolean in = a.intValue() >= 0 && b.intValue() <= 0;
            return Boolean.valueOf(not ? !in : in);
        }
    }

    static final class Case implements Node {
        final Node base;
        final List<Node[]> whens;
        final Node otherwise;

        Case(Node base, List<Node[]> whens, Node otherwise) {
            this.base = base;
            this.whens = whens;
            this.otherwise = otherwise;
        }

        public Object eval(Ctx c) {
            Object b = base == null ? null : base.eval(c);
            for (Node[] w : whens) {
                Object cond = w[0].eval(c);
                boolean match;
                if (base == null) {
                    match = truth(cond);
                } else {
                    Integer k = compare(b, cond);
                    match = k != null && k.intValue() == 0;
                }
                if (match) {
                    return w[1].eval(c);
                }
            }
            return otherwise == null ? null : otherwise.eval(c);
        }
    }

    // Parser state shared by nested selects.
    static Db current;

    static final class Parser {
        final Db db;
        final List<Token> t;
        int i;

        Parser(Db db, List<Token> t) {
            this.db = db;
            current = db;
            this.t = t;
        }

        Token peek() {
            return t.get(i);
        }

        Token peek(int k) {
            int j = i + k;
            return j < t.size() ? t.get(j) : t.get(t.size() - 1);
        }

        boolean is(String kw) {
            Token x = peek();
            return x.type == T_IDENT && x.text.equalsIgnoreCase(kw);
        }

        boolean isPunct(String p) {
            Token x = peek();
            return x.type == T_PUNCT && x.text.equals(p);
        }

        boolean accept(String kw) {
            if (is(kw)) {
                i++;
                return true;
            }
            return false;
        }

        boolean acceptPunct(String p) {
            if (isPunct(p)) {
                i++;
                return true;
            }
            return false;
        }

        void expect(String kw) {
            if (!accept(kw)) {
                throw new SqlException("ORA-00933", "SQL command not properly ended near '" + peek().text + "'");
            }
        }

        void expectPunct(String p) {
            if (!acceptPunct(p)) {
                throw new SqlException("ORA-00906", "missing " + p + " near '" + peek().text + "'");
            }
        }

        String ident() {
            Token x = peek();
            if (x.type != T_IDENT) {
                throw new SqlException("ORA-00904", "invalid identifier near '" + x.text + "'");
            }
            i++;
            return x.text;
        }

        void statement(Db.Result r) {
            if (is("select")) {
                selectInto(r);
                return;
            }
            if (accept("create")) {
                if (accept("table")) {
                    createTable(r);
                    return;
                }
                if (accept("sequence")) {
                    createSequence(r);
                    return;
                }
                if (accept("index") || accept("unique")) {
                    skipToEnd();
                    r.message = "Index created.";
                    r.updateCount = 0;
                    return;
                }
                if (accept("view")) {
                    skipToEnd();
                    r.message = "View created.";
                    r.updateCount = 0;
                    return;
                }
                throw new SqlException("ORA-00901", "invalid CREATE command");
            }
            if (accept("drop")) {
                if (accept("table")) {
                    String n = qualifiedName();
                    if (db.tables.remove(n.toUpperCase()) == null) {
                        throw new SqlException("ORA-00942", "table or view does not exist");
                    }
                    r.message = "Table dropped.";
                    r.updateCount = 0;
                    return;
                }
                if (accept("sequence")) {
                    String n = qualifiedName();
                    if (db.sequences.remove(n.toUpperCase()) == null) {
                        throw new SqlException("ORA-02289", "sequence does not exist");
                    }
                    r.message = "Sequence dropped.";
                    r.updateCount = 0;
                    return;
                }
                throw new SqlException("ORA-00905", "missing keyword");
            }
            if (accept("truncate")) {
                accept("table");
                String n = qualifiedName();
                Db.Table tb = tableOrFail(n);
                tb.rows.clear();
                r.message = "Table truncated.";
                r.updateCount = 0;
                return;
            }
            if (accept("insert")) {
                insert(r);
                return;
            }
            if (accept("update")) {
                update(r);
                return;
            }
            if (accept("delete")) {
                delete(r);
                return;
            }
            if (accept("commit") || accept("rollback")) {
                r.message = "Commit complete.";
                r.updateCount = 0;
                return;
            }
            if (accept("alter")) {
                accept("table");
                String n = qualifiedName();
                Db.Table tb = tableOrFail(n);
                if (accept("add")) {
                    acceptPunct("(");
                    while (true) {
                        columnDef(tb);
                        if (!acceptPunct(",")) {
                            break;
                        }
                    }
                    acceptPunct(")");
                    r.message = "Table altered.";
                    r.updateCount = 0;
                    return;
                }
                throw new SqlException("ORA-00905", "missing keyword");
            }
            if (accept("desc") || accept("describe")) {
                String n = qualifiedName();
                Db.Table tb = tableOrFail(n);
                r.columns.add("COLUMN");
                r.columns.add("TYPE");
                r.columns.add("NULLABLE");
                for (Db.Column c : tb.columns) {
                    r.rows.add(new Object[] {c.name, c.describe(), c.notNull ? "NO" : "YES"});
                }
                r.message = tb.columns.size() + " rows selected.";
                return;
            }
            if (accept("explain")) {
                skipToEnd();
                r.message = "Plan";
                return;
            }
            if (accept("set") || accept("whenever") || accept("spool") || accept("prompt")) {
                skipToEnd();
                r.updateCount = 0;
                return;
            }
            if (accept("begin") || accept("declare")) {
                skipToEnd();
                r.message = "PL/SQL procedure successfully completed.";
                r.updateCount = 0;
                return;
            }
            throw new SqlException("ORA-00900", "invalid SQL statement");
        }

        void skipToEnd() {
            while (peek().type != T_END) {
                i++;
            }
        }

        String qualifiedName() {
            String n = ident();
            while (isPunct(".")) {
                i++;
                n = n + "." + ident();
            }
            return n;
        }

        Db.Table tableOrFail(String name) {
            Db.Table tb = db.table(name);
            if (tb == null) {
                throw new SqlException("ORA-00942", "table or view does not exist");
            }
            return tb;
        }

        void createTable(Db.Result r) {
            String name = qualifiedName();
            if (db.table(name) != null) {
                throw new SqlException("ORA-00955", "name is already used by an existing object");
            }
            Db.Table tb = new Db.Table(name);
            expectPunct("(");
            while (true) {
                if (is("primary") || is("constraint") || is("unique") || is("foreign")) {
                    tableConstraint(tb);
                } else {
                    columnDef(tb);
                }
                if (!acceptPunct(",")) {
                    break;
                }
            }
            expectPunct(")");
            db.tables.put(tb.name, tb);
            r.message = "Table " + tb.name + " created.";
            r.updateCount = 0;
        }

        void tableConstraint(Db.Table tb) {
            accept("constraint");
            if (peek().type == T_IDENT && !is("primary") && !is("unique") && !is("foreign")) {
                i++;
            }
            if (accept("primary")) {
                accept("key");
                expectPunct("(");
                List<String> cols = new ArrayList<String>();
                while (true) {
                    cols.add(ident());
                    if (!acceptPunct(",")) {
                        break;
                    }
                }
                expectPunct(")");
                for (String c : cols) {
                    Db.Column col = tb.column(c);
                    if (col != null) {
                        col.primaryKey = true;
                        col.notNull = true;
                    }
                }
                return;
            }
            if (accept("foreign")) {
                accept("key");
                skipParens();
                accept("references");
                qualifiedName();
                skipParens();
                return;
            }
            if (accept("unique")) {
                skipParens();
            }
        }

        void skipParens() {
            acceptPunct("(");
            int depth = 1;
            while (depth > 0 && peek().type != T_END) {
                if (isPunct("(")) {
                    depth++;
                } else if (isPunct(")")) {
                    depth--;
                }
                i++;
            }
        }

        void columnDef(Db.Table tb) {
            String cname = ident();
            String type = ident().toUpperCase(Locale.ROOT);
            if (type.equals("DOUBLE")) {
                accept("precision");
                type = "NUMBER";
            }
            if (type.equals("INT") || type.equals("INTEGER") || type.equals("DECIMAL") || type.equals("NUMERIC")) {
                type = "NUMBER";
            }
            Db.Column c = new Db.Column(cname, type);
            if (acceptPunct("(")) {
                String a = peek().text;
                i++;
                if (type.equals("NUMBER")) {
                    c.precision = Integer.valueOf(Integer.parseInt(a));
                    if (acceptPunct(",")) {
                        c.scale = Integer.valueOf(Integer.parseInt(peek().text));
                        i++;
                    }
                } else {
                    c.length = Integer.parseInt(a);
                    if (already("BYTE") || already("CHAR")) {
                        // unit keyword, ignored
                    }
                }
                expectPunct(")");
            } else if (type.equals("VARCHAR2") || type.equals("VARCHAR") || type.equals("CHAR")) {
                c.length = 255;
            }
            if (type.equals("VARCHAR")) {
                c.type = "VARCHAR2";
            }
            while (true) {
                if (accept("not")) {
                    expect("null");
                    c.notNull = true;
                } else if (accept("null")) {
                    // explicit nullable
                } else if (accept("primary")) {
                    expect("key");
                    c.primaryKey = true;
                    c.notNull = true;
                } else if (accept("unique")) {
                    // uniqueness enforced only for primary keys
                } else if (accept("default")) {
                    expr();
                } else if (accept("check")) {
                    skipParens();
                } else if (accept("references")) {
                    qualifiedName();
                    skipParens();
                } else {
                    break;
                }
            }
            tb.columns.add(c);
        }

        boolean already(String kw) {
            if (is(kw)) {
                i++;
                return true;
            }
            return false;
        }

        void createSequence(Db.Result r) {
            String n = qualifiedName();
            Db.Sequence s = new Db.Sequence(n);
            while (peek().type != T_END) {
                if (accept("start")) {
                    accept("with");
                    s.next = new BigDecimal(peek().text);
                    i++;
                } else if (accept("increment")) {
                    accept("by");
                    s.increment = new BigDecimal(peek().text);
                    i++;
                } else if (accept("minvalue") || accept("maxvalue") || accept("cache")) {
                    i++;
                    if (peek().type == T_NUM) {
                        i++;
                    }
                } else if (accept("nocache") || accept("nocycle") || accept("cycle") || accept("nomaxvalue") || accept("nominvalue") || accept("order")) {
                    // flags
                } else {
                    i++;
                }
            }
            db.sequences.put(s.name, s);
            r.message = "Sequence " + s.name + " created.";
            r.updateCount = 0;
        }

        void insert(Db.Result r) {
            accept("into");
            String name = qualifiedName();
            Db.Table tb = tableOrFail(name);
            List<Integer> cols = new ArrayList<Integer>();
            if (acceptPunct("(")) {
                while (true) {
                    String c = ident();
                    int idx = tb.indexOf(c);
                    if (idx < 0) {
                        throw new SqlException("ORA-00904", "invalid identifier");
                    }
                    cols.add(Integer.valueOf(idx));
                    if (!acceptPunct(",")) {
                        break;
                    }
                }
                expectPunct(")");
            }
            int count = 0;
            if (accept("values")) {
                do {
                    expectPunct("(");
                    List<Object> vals = new ArrayList<Object>();
                    Ctx c = new Ctx();
                    while (true) {
                        if (is("null")) {
                            i++;
                            vals.add(null);
                        } else {
                            vals.add(expr().eval(c));
                        }
                        if (!acceptPunct(",")) {
                            break;
                        }
                    }
                    expectPunct(")");
                    insertRow(tb, cols, vals);
                    count++;
                } while (acceptPunct(","));
            } else if (is("select")) {
                Db.Result sub = new Db.Result();
                selectInto(sub);
                for (Object[] row : sub.rows) {
                    List<Object> vals = new ArrayList<Object>();
                    for (Object v : row) {
                        vals.add(v);
                    }
                    insertRow(tb, cols, vals);
                    count++;
                }
            } else {
                throw new SqlException("ORA-00933", "SQL command not properly ended");
            }
            r.updateCount = count;
            r.message = count + (count == 1 ? " row created." : " rows created.");
        }

        void insertRow(Db.Table tb, List<Integer> cols, List<Object> vals) {
            Object[] row = new Object[tb.columns.size()];
            if (cols.isEmpty()) {
                for (int k = 0; k < vals.size() && k < row.length; k++) {
                    row[k] = coerce(tb.columns.get(k), vals.get(k));
                }
            } else {
                if (cols.size() != vals.size()) {
                    throw new SqlException("ORA-00947", "not enough values");
                }
                for (int k = 0; k < cols.size(); k++) {
                    row[cols.get(k).intValue()] = coerce(tb.columns.get(cols.get(k).intValue()), vals.get(k));
                }
            }
            for (int k = 0; k < tb.columns.size(); k++) {
                Db.Column c = tb.columns.get(k);
                if (row[k] == null && c.notNull) {
                    throw new SqlException("ORA-01400", "cannot insert NULL into (\"" + tb.name + "\".\"" + c.name + "\")");
                }
            }
            for (int k = 0; k < tb.columns.size(); k++) {
                if (tb.columns.get(k).primaryKey && row[k] != null) {
                    for (Object[] existing : tb.rows) {
                        Integer cmp = compare(existing[k], row[k]);
                        if (cmp != null && cmp.intValue() == 0) {
                            throw new SqlException("ORA-00001", "unique constraint (" + tb.name + "." + tb.columns.get(k).name + ") violated");
                        }
                    }
                }
            }
            tb.rows.add(row);
        }

        static Object coerce(Db.Column c, Object v) {
            if (v == null) {
                return null;
            }
            if (c.type.equals("NUMBER")) {
                BigDecimal b = Db.number(v);
                if (b == null) {
                    throw new SqlException("ORA-01722", "invalid number");
                }
                return Db.scaled(b, c.scale);
            }
            if (c.type.equals("DATE")) {
                if (v instanceof Db.DateVal) {
                    return v;
                }
                Db.DateVal d = asDate(v);
                if (d == null) {
                    try {
                        d = asDate(Db.text(v));
                    } catch (RuntimeException ignored) {
                        d = null;
                    }
                }
                if (d == null) {
                    throw new SqlException("ORA-01861", "literal does not match format string");
                }
                return d;
            }
            return Db.text(v);
        }

        void update(Db.Result r) {
            String name = qualifiedName();
            Db.Table tb = tableOrFail(name);
            accept("set");
            List<Integer> idx = new ArrayList<Integer>();
            List<Node> exprs = new ArrayList<Node>();
            while (true) {
                String c = ident();
                int k = tb.indexOf(c);
                if (k < 0) {
                    throw new SqlException("ORA-00904", "invalid identifier");
                }
                expectPunct("=");
                idx.add(Integer.valueOf(k));
                exprs.add(expr());
                if (!acceptPunct(",")) {
                    break;
                }
            }
            Node where = null;
            if (accept("where")) {
                where = expr();
            }
            int count = 0;
            for (Object[] row : tb.rows) {
                Ctx c = ctx(tb, row);
                if (where == null || truth(where.eval(c))) {
                    for (int k = 0; k < idx.size(); k++) {
                        Object nv = coerce(tb.columns.get(idx.get(k).intValue()), exprs.get(k).eval(c));
                        row[idx.get(k).intValue()] = nv;
                    }
                    for (int k = 0; k < tb.columns.size(); k++) {
                        if (tb.columns.get(k).notNull && row[k] == null) {
                            throw new SqlException("ORA-01407", "cannot update (" + tb.name + "." + tb.columns.get(k).name + ") to NULL");
                        }
                    }
                    count++;
                }
            }
            r.updateCount = count;
            r.message = count + (count == 1 ? " row updated." : " rows updated.");
        }

        void delete(Db.Result r) {
            accept("from");
            String name = qualifiedName();
            Db.Table tb = tableOrFail(name);
            Node where = null;
            if (accept("where")) {
                where = expr();
            }
            List<Object[]> keep = new ArrayList<Object[]>();
            int count = 0;
            for (Object[] row : tb.rows) {
                Ctx c = ctx(tb, row);
                if (where != null && !truth(where.eval(c))) {
                    keep.add(row);
                } else {
                    count++;
                }
            }
            tb.rows.clear();
            tb.rows.addAll(keep);
            r.updateCount = count;
            r.message = count + (count == 1 ? " row deleted." : " rows deleted.");
        }

        static Ctx ctx(Db.Table tb, Object[] row) {
            Ctx c = new Ctx();
            String alias = tb.name.toLowerCase(Locale.ROOT);
            for (int k = 0; k < tb.columns.size(); k++) {
                String col = tb.columns.get(k).name.toLowerCase(Locale.ROOT);
                c.vals.put(alias + "." + col, row[k]);
                if (!c.vals.containsKey(col)) {
                    c.vals.put(col, row[k]);
                }
            }
            return c;
        }

        // ---------------- SELECT

        static final class FromItem {
            String table;
            String alias;
            Select sub;
            boolean dual;
        }

        static final class Join {
            FromItem item;
            String type; // null = first, ",", "INNER", "LEFT", "RIGHT", "CROSS"
            Node on;
        }

        static final class SelectItem {
            Node expr;
            String alias;
            boolean star;
            String starTable;
        }

        static final class OrderItem {
            Node expr;
            String alias;
            boolean desc;
        }

        static final class Select {
            boolean distinct;
            List<SelectItem> items = new ArrayList<SelectItem>();
            List<Join> from = new ArrayList<Join>();
            Node where;
            List<Node> groupBy = new ArrayList<Node>();
            Node having;
            List<OrderItem> orderBy = new ArrayList<OrderItem>();
            Integer rownumLimit;
        }

        void selectInto(Db.Result r) {
            Select s = select();
            run(s, r);
        }

        Select select() {
            Select s = new Select();
            expect("select");
            if (accept("distinct")) {
                s.distinct = true;
            } else {
                accept("all");
            }
            while (true) {
                SelectItem it = new SelectItem();
                if (isPunct("*")) {
                    i++;
                    it.star = true;
                } else if (peek().type == T_IDENT && peek(1).type == T_PUNCT && peek(1).text.equals(".") && peek(2).type == T_PUNCT && peek(2).text.equals("*")) {
                    it.star = true;
                    it.starTable = ident();
                    i++;
                    i++;
                } else {
                    it.expr = expr();
                    if (accept("as")) {
                        it.alias = ident();
                    } else if (peek().type == T_IDENT && !is("from") && !is("where") && !is("group") && !is("order")
                            && !is("having") && !is("union") && !is("connect") && !is("start") && !is("join") && !is("inner")
                            && !is("left") && !is("right")) {
                        it.alias = ident();
                    }
                }
                s.items.add(it);
                if (!acceptPunct(",")) {
                    break;
                }
            }
            if (accept("from")) {
                while (true) {
                    Join j = new Join();
                    if (s.from.isEmpty()) {
                        j.type = null;
                    } else if (isPunct(",")) {
                        i++;
                        j.type = ",";
                    } else if (is("inner") || is("left") || is("right") || is("cross") || is("join")) {
                        if (accept("inner")) {
                            j.type = "INNER";
                        } else if (accept("left")) {
                            accept("outer");
                            j.type = "LEFT";
                        } else if (accept("right")) {
                            accept("outer");
                            j.type = "RIGHT";
                        } else if (accept("cross")) {
                            j.type = "CROSS";
                        } else {
                            j.type = "INNER";
                        }
                        accept("join");
                    } else if (accept("join")) {
                        j.type = "INNER";
                    } else {
                        break;
                    }
                    j.item = fromItem();
                    if (accept("on")) {
                        j.on = expr();
                    }
                    s.from.add(j);
                }
            }
            if (accept("where")) {
                s.where = expr();
            }
            if (accept("group")) {
                expect("by");
                while (true) {
                    s.groupBy.add(expr());
                    if (!acceptPunct(",")) {
                        break;
                    }
                }
                if (accept("having")) {
                    s.having = expr();
                }
            } else if (accept("having")) {
                s.having = expr();
            }
            if (accept("order")) {
                expect("by");
                while (true) {
                    OrderItem o = new OrderItem();
                    if (peek().type == T_IDENT && peek(1).type == T_PUNCT && (peek(1).text.equals(",") || peek(1).type == T_END)) {
                        o.alias = peek().text;
                        i++;
                    } else {
                        o.expr = expr();
                    }
                    if (accept("desc")) {
                        o.desc = true;
                    } else {
                        accept("asc");
                    }
                    accept("nulls");
                    if (accept("first") || accept("last")) {
                        // keep default null ordering
                    }
                    s.orderBy.add(o);
                    if (!acceptPunct(",")) {
                        break;
                    }
                }
            }
            return s;
        }

        FromItem fromItem() {
            FromItem f = new FromItem();
            if (acceptPunct("(")) {
                f.sub = select();
                expectPunct(")");
            } else {
                f.table = qualifiedName();
            }
            if (accept("as")) {
                f.alias = ident();
            } else if (peek().type == T_IDENT && !is("where") && !is("group") && !is("order") && !is("having")
                    && !is("join") && !is("inner") && !is("left") && !is("right") && !is("on") && !is("cross")) {
                f.alias = ident();
            }
            if (f.table != null && f.table.equalsIgnoreCase("dual")) {
                f.dual = true;
            }
            return f;
        }

        void run(Select s, Db.Result r) {
            List<Ctx> rows = new ArrayList<Ctx>();
            rows.add(new Ctx());
            boolean anyFrom = !s.from.isEmpty();
            for (Join j : s.from) {
                List<Ctx> produced = new ArrayList<Ctx>();
                FromItem f = j.item;
                List<Ctx> rightRows = rowsOf(f);
                if (!anyFrom) {
                    rows = rightRows;
                    anyFrom = true;
                    continue;
                }
                for (Ctx left : rows) {
                    boolean matched = false;
                    for (Ctx right : rightRows) {
                        Ctx merged = merge(left, right);
                        boolean ok = true;
                        if (j.on != null) {
                            merged.outer = null;
                            ok = truth(j.on.eval(merged));
                        }
                        if (ok) {
                            produced.add(merged);
                            matched = true;
                        }
                    }
                    if (!matched && "LEFT".equals(j.type)) {
                        produced.add(merge(left, nullRight(f)));
                    }
                }
                rows = produced;
            }
            if (s.where != null) {
                List<Ctx> filtered = new ArrayList<Ctx>();
                int rn = 1;
                for (final Ctx c : rows) {
                    final int cur = rn;
                    c.vals.put("rownum", BigDecimal.valueOf(cur));
                    if (truth(s.where.eval(c))) {
                        filtered.add(c);
                        rn++;
                    }
                }
                rows = filtered;
            }
            boolean grouped = !s.groupBy.isEmpty();
            if (!grouped) {
                for (SelectItem it : s.items) {
                    if (it.expr != null && hasAggregate(it.expr)) {
                        grouped = true;
                    }
                }
                if (s.having != null) {
                    grouped = true;
                }
            }
            List<String> header = new ArrayList<String>();
            List<Object> plan = new ArrayList<Object>();
            for (SelectItem it : s.items) {
                if (it.star) {
                    List<String> keys = starColumns(s, it.starTable);
                    for (String k : keys) {
                        plan.add(k);
                        header.add(k.substring(k.lastIndexOf('.') + 1).toUpperCase(Locale.ROOT));
                    }
                } else {
                    plan.add(it.expr);
                    header.add(it.alias != null ? it.alias.toUpperCase(Locale.ROOT) : labelOf(it.expr));
                }
            }
            List<Object[]> out = new ArrayList<Object[]>();
            List<Ctx> outCtx = new ArrayList<Ctx>();
            if (grouped) {
                Map<List<String>, List<Object>> groups = new LinkedHashMap<List<String>, List<Object>>();
                if (s.groupBy.isEmpty() && rows.isEmpty()) {
                    groups.put(new ArrayList<String>(), new ArrayList<Object>());
                }
                for (Ctx c : rows) {
                    List<String> key = new ArrayList<String>();
                    for (Node g : s.groupBy) {
                        key.add(Db.text(g.eval(c)));
                    }
                    List<Object> bucket = groups.get(key);
                    if (bucket == null) {
                        bucket = new ArrayList<Object>();
                        groups.put(key, bucket);
                    }
                    bucket.add(c);
                }
                for (List<Object> bucket : groups.values()) {
                    Ctx g = new Ctx();
                    if (!bucket.isEmpty()) {
                        g.vals.putAll(((Ctx) bucket.get(0)).vals);
                    }
                    g.group = bucket;
                    if (s.having != null && !truth(s.having.eval(g))) {
                        continue;
                    }
                    Object[] row = project(plan, g);
                    out.add(row);
                    outCtx.add(g);
                }
            } else {
                for (Ctx c : rows) {
                    out.add(project(plan, c));
                    outCtx.add(c);
                }
            }
            if (s.distinct) {
                List<Object[]> uniq = new ArrayList<Object[]>();
                List<Ctx> uniqCtx = new ArrayList<Ctx>();
                Set<String> seen = new HashSet<String>();
                for (int k = 0; k < out.size(); k++) {
                    StringBuilder key = new StringBuilder();
                    for (Object v : out.get(k)) {
                        key.append(Db.text(v)).append('\u0001');
                    }
                    if (seen.add(key.toString())) {
                        uniq.add(out.get(k));
                        uniqCtx.add(outCtx.get(k));
                    }
                }
                out = uniq;
                outCtx = uniqCtx;
            }
            if (!s.orderBy.isEmpty()) {
                List<Integer> order = new ArrayList<Integer>();
                for (int k = 0; k < out.size(); k++) {
                    order.add(Integer.valueOf(k));
                }
                final List<Object[]> fo = out;
                final List<Ctx> fc = outCtx;
                final List<OrderItem> oi = s.orderBy;
                final List<String> fh = header;
                java.util.Collections.sort(order, new java.util.Comparator<Integer>() {
                    public int compare(Integer a, Integer b) {
                        for (OrderItem o : oi) {
                            Object va = orderValue(o, fc.get(a.intValue()), fo.get(a.intValue()), fh);
                            Object vb = orderValue(o, fc.get(b.intValue()), fo.get(b.intValue()), fh);
                            if (va == null && vb == null) {
                                continue;
                            }
                            if (va == null) {
                                return o.desc ? -1 : 1;
                            }
                            if (vb == null) {
                                return o.desc ? 1 : -1;
                            }
                            Integer cmp = SqlEngine.compare(va, vb);
                            if (cmp != null && cmp.intValue() != 0) {
                                return o.desc ? -cmp.intValue() : cmp.intValue();
                            }
                        }
                        return a.compareTo(b);
                    }
                });
                List<Object[]> so = new ArrayList<Object[]>();
                List<Ctx> sc = new ArrayList<Ctx>();
                for (Integer k : order) {
                    so.add(fo.get(k.intValue()));
                    sc.add(fc.get(k.intValue()));
                }
                out = so;
                outCtx = sc;
            }
            if (s.rownumLimit != null) {
                // handled in where by rownum pseudo column
            }
            for (String h : header) {
                r.columns.add(h);
                r.types.add("VARCHAR2");
            }
            for (Object[] row : out) {
                r.rows.add(row);
            }
            int n = out.size();
            r.message = n + (n == 1 ? " row selected." : " rows selected.");
        }

        List<String> starColumns(Select s, String onlyTable) {
            List<String> cols = new ArrayList<String>();
            for (Join j : s.from) {
                FromItem f = j.item;
                String prefix = f.alias != null ? f.alias : (f.table != null ? f.table : "sub");
                if (f.dual) {
                    continue;
                }
                if (onlyTable != null && !onlyTable.equalsIgnoreCase(prefix) && !(f.table != null && onlyTable.equalsIgnoreCase(f.table))) {
                    continue;
                }
                Db.Table tb = f.table != null ? db.table(f.table) : null;
                if (tb != null) {
                    for (Db.Column c : tb.columns) {
                        cols.add(prefix.toLowerCase(Locale.ROOT) + "." + c.name.toLowerCase(Locale.ROOT));
                    }
                } else if (f.sub != null) {
                    Db.Result tmp = new Db.Result();
                    runQuiet(f.sub, tmp);
                    for (String c : tmp.columns) {
                        cols.add(prefix.toLowerCase(Locale.ROOT) + "." + c.toLowerCase(Locale.ROOT));
                    }
                }
            }
            return cols;
        }

        void runQuiet(Select s, Db.Result r) {
            run(s, r);
        }

        Object orderValue(OrderItem o, Ctx c, Object[] row, List<String> header) {
            if (o.alias != null) {
                for (int k = 0; k < header.size(); k++) {
                    if (header.get(k).equalsIgnoreCase(o.alias)) {
                        return row[k];
                    }
                }
                return c.get(o.alias);
            }
            try {
                return o.expr.eval(c);
            } catch (RuntimeException e) {
                return null;
            }
        }

        Object[] project(List<Object> plan, Ctx c) {
            List<Object> vals = new ArrayList<Object>();
            for (Object item : plan) {
                if (item instanceof String) {
                    vals.add(c.get((String) item));
                } else {
                    vals.add(((Node) item).eval(c));
                }
            }
            return vals.toArray();
        }

        List<Ctx> rowsOf(FromItem f) {
            List<Ctx> out = new ArrayList<Ctx>();
            if (f.dual) {
                Ctx c = new Ctx();
                c.vals.put("dual.dummy", "X");
                c.vals.put("dummy", "X");
                out.add(c);
                return out;
            }
            if (f.sub != null) {
                Db.Result tmp = new Db.Result();
                run(f.sub, tmp);
                String prefix = (f.alias != null ? f.alias : "sub").toLowerCase(Locale.ROOT);
                for (Object[] row : tmp.rows) {
                    Ctx c = new Ctx();
                    for (int k = 0; k < tmp.columns.size(); k++) {
                        String col = tmp.columns.get(k).toLowerCase(Locale.ROOT);
                        c.vals.put(prefix + "." + col, row[k]);
                        if (!c.vals.containsKey(col)) {
                            c.vals.put(col, row[k]);
                        }
                    }
                    out.add(c);
                }
                return out;
            }
            Db.Table tb = tableOrFail(f.table);
            String prefix = (f.alias != null ? f.alias : tb.name).toLowerCase(Locale.ROOT);
            for (Object[] row : tb.rows) {
                Ctx c = new Ctx();
                for (int k = 0; k < tb.columns.size(); k++) {
                    String col = tb.columns.get(k).name.toLowerCase(Locale.ROOT);
                    c.vals.put(prefix + "." + col, row[k]);
                    if (!c.vals.containsKey(col)) {
                        c.vals.put(col, row[k]);
                    }
                }
                out.add(c);
            }
            return out;
        }

        Ctx nullRight(FromItem f) {
            Ctx c = new Ctx();
            Db.Table tb = f.table != null ? db.table(f.table) : null;
            if (tb != null) {
                String prefix = (f.alias != null ? f.alias : tb.name).toLowerCase(Locale.ROOT);
                for (Db.Column col : tb.columns) {
                    String k = col.name.toLowerCase(Locale.ROOT);
                    c.vals.put(prefix + "." + k, null);
                    if (!c.vals.containsKey(k)) {
                        c.vals.put(k, null);
                    }
                }
            }
            return c;
        }

        static Ctx merge(Ctx a, Ctx b) {
            Ctx c = new Ctx();
            c.vals.putAll(a.vals);
            if (b != null) {
                for (Map.Entry<String, Object> e : b.vals.entrySet()) {
                    if (!c.vals.containsKey(e.getKey())) {
                        c.vals.put(e.getKey(), e.getValue());
                    }
                }
            }
            return c;
        }

        boolean hasAggregate(Node n) {
            if (n instanceof Func) {
                Func f = (Func) n;
                if (f.aggregate()) {
                    return true;
                }
                for (Node a : f.args) {
                    if (hasAggregate(a)) {
                        return true;
                    }
                }
                return false;
            }
            if (n instanceof BinOp) {
                return hasAggregate(((BinOp) n).l) || hasAggregate(((BinOp) n).r);
            }
            if (n instanceof Neg) {
                return hasAggregate(((Neg) n).n);
            }
            if (n instanceof Case) {
                Case c = (Case) n;
                if (c.base != null && hasAggregate(c.base)) {
                    return true;
                }
                for (Node[] w : c.whens) {
                    if (hasAggregate(w[0]) || hasAggregate(w[1])) {
                        return true;
                    }
                }
                return c.otherwise != null && hasAggregate(c.otherwise);
            }
            return false;
        }

        static String labelOf(Node n) {
            if (n instanceof ColRef) {
                String s = ((ColRef) n).name;
                return s.substring(s.lastIndexOf('.') + 1).toUpperCase(Locale.ROOT);
            }
            if (n instanceof Lit) {
                Object v = ((Lit) n).v;
                return v == null ? "NULL" : Db.text(v).toUpperCase(Locale.ROOT);
            }
            if (n instanceof Func) {
                return ((Func) n).name.toUpperCase(Locale.ROOT);
            }
            return "EXPR";
        }

        // ---------------- expressions

        Node expr() {
            return or();
        }

        Node or() {
            Node n = and();
            while (accept("or")) {
                n = new BinOp("or", n, and());
            }
            return n;
        }

        Node and() {
            Node n = not();
            while (accept("and")) {
                n = new BinOp("and", n, not());
            }
            return n;
        }

        Node not() {
            if (accept("not")) {
                return new Neg(not());
            }
            return predicate();
        }

        Node predicate() {
            Node n = additive();
            while (true) {
                if (accept("is")) {
                    boolean not = accept("not");
                    if (accept("null")) {
                        n = new IsNull(n, not);
                        continue;
                    }
                    throw new SqlException("ORA-00908", "missing NULL keyword");
                }
                if (is("not") && (peek(1).text.equalsIgnoreCase("like") || peek(1).text.equalsIgnoreCase("in") || peek(1).text.equalsIgnoreCase("between"))) {
                    i++;
                    if (accept("like")) {
                        n = new Like(n, additive(), true);
                        continue;
                    }
                    if (accept("in")) {
                        n = inList(n, true);
                        continue;
                    }
                    if (accept("between")) {
                        Node lo = additive();
                        expect("and");
                        n = new Between(n, lo, additive(), true);
                        continue;
                    }
                }
                if (accept("like")) {
                    n = new Like(n, additive(), false);
                    continue;
                }
                if (accept("in")) {
                    n = inList(n, false);
                    continue;
                }
                if (accept("between")) {
                    Node lo = additive();
                    expect("and");
                    n = new Between(n, lo, additive(), false);
                    continue;
                }
                if (isPunct("=") || isPunct("<>") || isPunct("!=") || isPunct("<") || isPunct(">") || isPunct("<=") || isPunct(">=")) {
                    String op = peek().text;
                    i++;
                    // Oracle supports (a, b) = (SELECT ...) but that is out of scope
                    n = new BinOp(op, n, additive());
                    continue;
                }
                return n;
            }
        }

        Node inList(Node left, boolean not) {
            expectPunct("(");
            if (is("select")) {
                Select s = select();
                expectPunct(")");
                // evaluate subquery into literals is done lazily with a special node
                final Select sub = s;
                final Node l = left;
                final boolean neg = not;
                final Db dbRef = this.db;
                return new Node() {
                    public Object eval(Ctx c) {
                        Db.Result tmp = new Db.Result();
                        new Parser(dbRef, new ArrayList<Token>()).run(sub, tmp);
                        for (Object[] row : tmp.rows) {
                            Integer k = compare(l.eval(c), row[0]);
                            if (k != null && k.intValue() == 0) {
                                return Boolean.valueOf(!neg);
                            }
                        }
                        return Boolean.valueOf(neg);
                    }
                };
            }
            List<Node> items = new ArrayList<Node>();
            while (true) {
                items.add(additive());
                if (!acceptPunct(",")) {
                    break;
                }
            }
            expectPunct(")");
            return new InList(left, items, null, not);
        }

        Node additive() {
            Node n = multiplicative();
            while (isPunct("+") || isPunct("-")) {
                String op = peek().text;
                i++;
                n = new BinOp(op, n, multiplicative());
            }
            return n;
        }

        Node multiplicative() {
            Node n = concat();
            while (isPunct("*") || isPunct("/")) {
                String op = peek().text;
                i++;
                n = new BinOp(op, n, concat());
            }
            return n;
        }

        Node concat() {
            Node n = unary();
            while (isPunct("||")) {
                i++;
                n = new BinOp("||", n, unary());
            }
            return n;
        }

        Node unary() {
            if (acceptPunct("-")) {
                return new Neg(unary());
            }
            if (acceptPunct("+")) {
                return unary();
            }
            return primary();
        }

        Node primary() {
            Token x = peek();
            if (x.type == T_NUM) {
                i++;
                return new Lit(new BigDecimal(x.text));
            }
            if (x.type == T_STR) {
                i++;
                return new Lit(x.text);
            }
            if (isPunct("(")) {
                i++;
                if (is("select")) {
                    final Select s = select();
                    final Db dbRef = this.db;
                    expectPunct(")");
                    return new Node() {
                        public Object eval(Ctx c) {
                            Db.Result tmp = new Db.Result();
                            new Parser(dbRef, new ArrayList<Token>()).run(s, tmp);
                            return tmp.rows.isEmpty() ? null : tmp.rows.get(0)[0];
                        }
                    };
                }
                Node n = expr();
                expectPunct(")");
                return n;
            }
            if (x.text.equalsIgnoreCase("case")) {
                i++;
                Node base = null;
                if (!is("when")) {
                    base = expr();
                }
                List<Node[]> whens = new ArrayList<Node[]>();
                while (accept("when")) {
                    Node cond = expr();
                    expect("then");
                    Node val = expr();
                    whens.add(new Node[] {cond, val});
                }
                Node otherwise = null;
                if (accept("else")) {
                    otherwise = expr();
                }
                expect("end");
                return new Case(base, whens, otherwise);
            }
            if (x.text.equalsIgnoreCase("null")) {
                i++;
                return new Lit(null);
            }
            if (x.text.equalsIgnoreCase("sysdate") || x.text.equalsIgnoreCase("current_date") || x.text.equalsIgnoreCase("systimestamp")) {
                i++;
                return new Lit(new Db.DateVal(System.currentTimeMillis()));
            }
            if (x.text.equalsIgnoreCase("user") && !(peek(1).type == T_PUNCT && peek(1).text.equals("("))) {
                i++;
                return new Lit("STUDENT");
            }
            if (x.type == T_IDENT) {
                String name = x.text;
                i++;
                StringBuilder full = new StringBuilder(name);
                // sequence pseudo column or table qualified column
                while (isPunct(".") && peek(1).type == T_IDENT) {
                    i++;
                    String part = ident();
                    full.append('.').append(part);
                    if (part.equalsIgnoreCase("nextval")) {
                        return new SeqRef(full.substring(0, full.length() - 8), true);
                    }
                    if (part.equalsIgnoreCase("curval")) {
                        return new SeqRef(full.substring(0, full.length() - 7), false);
                    }
                }
                String f = full.toString();
                if (isPunct("(")) {
                    i++;
                    List<Node> args = new ArrayList<Node>();
                    boolean star = false;
                    if (isPunct("*")) {
                        i++;
                        star = true;
                    } else if (!isPunct(")")) {
                        while (true) {
                            if (is("distinct")) {
                                i++;
                            }
                            args.add(expr());
                            if (!acceptPunct(",")) {
                                break;
                            }
                        }
                    }
                    expectPunct(")");
                    return new Func(f.substring(f.lastIndexOf('.') + 1), args, star);
                }
                if (f.indexOf('.') >= 0) {
                    String head = f.substring(0, f.indexOf('.')).toUpperCase(Locale.ROOT);
                    if (db.sequences.containsKey(head) && db.tables.get(head) == null) {
                        throw new SqlException("ORA-00904", "invalid identifier");
                    }
                }
                if (f.equalsIgnoreCase("rownum") || f.equalsIgnoreCase("ROWID")) {
                    return new ColRef("rownum");
                }
                return new ColRef(f);
            }
            throw new SqlException("ORA-00936", "missing expression near '" + x.text + "'");
        }
    }

    // -------------------------------------------------------------- functions

    static final class Functions {
        static Object call(String name, Object[] a) {
            String n = name.toLowerCase(Locale.ROOT);
            if (n.equals("nvl")) {
                return a[0] != null ? a[0] : a[1];
            }
            if (n.equals("nvl2")) {
                return a[0] != null ? a[1] : a[2];
            }
            if (n.equals("coalesce")) {
                for (Object v : a) {
                    if (v != null) {
                        return v;
                    }
                }
                return null;
            }
            if (n.equals("nullif")) {
                Integer c = compare(a[0], a[1]);
                return (c != null && c.intValue() == 0) ? null : a[0];
            }
            if (n.equals("decode")) {
                Object subject = a[0];
                int k = 1;
                while (k + 1 < a.length) {
                    Integer c = compare(subject, a[k]);
                    if (subject == null ? a[k] == null : (c != null && c.intValue() == 0)) {
                        return a[k + 1];
                    }
                    k += 2;
                }
                return k < a.length ? a[k] : null;
            }
            if (n.equals("upper")) {
                return a[0] == null ? null : Db.text(a[0]).toUpperCase(Locale.ROOT);
            }
            if (n.equals("lower")) {
                return a[0] == null ? null : Db.text(a[0]).toLowerCase(Locale.ROOT);
            }
            if (n.equals("initcap")) {
                if (a[0] == null) {
                    return null;
                }
                String s = Db.text(a[0]).toLowerCase(Locale.ROOT);
                StringBuilder b = new StringBuilder();
                boolean up = true;
                for (int i = 0; i < s.length(); i++) {
                    char c = s.charAt(i);
                    b.append(up ? Character.toUpperCase(c) : c);
                    up = !Character.isLetterOrDigit(c);
                }
                return b.toString();
            }
            if (n.equals("length") || n.equals("lengthb")) {
                return a[0] == null ? null : BigDecimal.valueOf(Db.text(a[0]).length());
            }
            if (n.equals("substr") || n.equals("substring")) {
                if (a[0] == null) {
                    return null;
                }
                String s = Db.text(a[0]);
                int start = Db.number(a[1]).intValue();
                int len = a.length > 2 ? Db.number(a[2]).intValue() : s.length() - start + 1;
                int from = start > 0 ? start - 1 : Math.max(0, s.length() + start);
                int to = Math.min(s.length(), from + len);
                if (from > s.length()) {
                    return "";
                }
                return s.substring(Math.min(from, s.length()), Math.max(Math.min(from, s.length()), to));
            }
            if (n.equals("instr")) {
                if (a[0] == null || a[1] == null) {
                    return null;
                }
                String s = Db.text(a[0]);
                String sub = Db.text(a[1]);
                int from = a.length > 2 ? Db.number(a[2]).intValue() : 1;
                return BigDecimal.valueOf(s.indexOf(sub, Math.max(0, from - 1)) + 1);
            }
            if (n.equals("trim")) {
                return a[0] == null ? null : Db.text(a[0]).trim();
            }
            if (n.equals("ltrim")) {
                if (a[0] == null) {
                    return null;
                }
                String s = Db.text(a[0]);
                String cut = a.length > 1 ? Db.text(a[1]) : " ";
                int i = 0;
                while (i < s.length() && cut.indexOf(s.charAt(i)) >= 0) {
                    i++;
                }
                return s.substring(i);
            }
            if (n.equals("rtrim")) {
                if (a[0] == null) {
                    return null;
                }
                String s = Db.text(a[0]);
                String cut = a.length > 1 ? Db.text(a[1]) : " ";
                int i = s.length();
                while (i > 0 && cut.indexOf(s.charAt(i - 1)) >= 0) {
                    i--;
                }
                return s.substring(0, i);
            }
            if (n.equals("lpad") || n.equals("rpad")) {
                if (a[0] == null) {
                    return null;
                }
                String s = Db.text(a[0]);
                int len = Db.number(a[1]).intValue();
                String pad = a.length > 2 ? Db.text(a[2]) : " ";
                if (s.length() >= len) {
                    return s.substring(0, len);
                }
                StringBuilder b = new StringBuilder();
                while (b.length() < len - s.length()) {
                    b.append(pad);
                }
                b.setLength(Math.max(0, len - s.length()));
                return n.equals("lpad") ? b.toString() + s : s + b.toString();
            }
            if (n.equals("replace")) {
                if (a[0] == null) {
                    return null;
                }
                String s = Db.text(a[0]);
                String from = Db.text(a[1]);
                String to = a.length > 2 && a[2] != null ? Db.text(a[2]) : "";
                return s.replace(from, to);
            }
            if (n.equals("concat")) {
                if (a[0] == null && a[1] == null) {
                    return null;
                }
                return (a[0] == null ? "" : Db.text(a[0])) + (a[1] == null ? "" : Db.text(a[1]));
            }
            if (n.equals("abs")) {
                BigDecimal b = Db.number(a[0]);
                return b == null ? null : b.abs();
            }
            if (n.equals("ceil") || n.equals("ceiling")) {
                BigDecimal b = Db.number(a[0]);
                return b == null ? null : b.setScale(0, RoundingMode.CEILING);
            }
            if (n.equals("floor")) {
                BigDecimal b = Db.number(a[0]);
                return b == null ? null : b.setScale(0, RoundingMode.FLOOR);
            }
            if (n.equals("round")) {
                BigDecimal b = Db.number(a[0]);
                if (b == null) {
                    return null;
                }
                int sc = a.length > 1 ? Db.number(a[1]).intValue() : 0;
                return b.setScale(sc, RoundingMode.HALF_UP);
            }
            if (n.equals("trunc")) {
                if (a[0] instanceof Db.DateVal) {
                    Db.DateVal d = (Db.DateVal) a[0];
                    java.util.Calendar cal = java.util.Calendar.getInstance();
                    cal.setTimeInMillis(d.millis);
                    cal.set(java.util.Calendar.HOUR_OF_DAY, 0);
                    cal.set(java.util.Calendar.MINUTE, 0);
                    cal.set(java.util.Calendar.SECOND, 0);
                    cal.set(java.util.Calendar.MILLISECOND, 0);
                    if (a.length > 1 && "MM".equalsIgnoreCase(Db.text(a[1]))) {
                        cal.set(java.util.Calendar.DAY_OF_MONTH, 1);
                    }
                    return new Db.DateVal(cal.getTimeInMillis());
                }
                BigDecimal b = Db.number(a[0]);
                if (b == null) {
                    return null;
                }
                int sc = a.length > 1 ? Db.number(a[1]).intValue() : 0;
                return b.setScale(sc, RoundingMode.DOWN);
            }
            if (n.equals("mod")) {
                BigDecimal x = Db.number(a[0]);
                BigDecimal y = Db.number(a[1]);
                if (x == null || y == null) {
                    return null;
                }
                if (y.signum() == 0) {
                    return x;
                }
                return x.remainder(y);
            }
            if (n.equals("power")) {
                BigDecimal x = Db.number(a[0]);
                BigDecimal y = Db.number(a[1]);
                if (x == null || y == null) {
                    return null;
                }
                return BigDecimal.valueOf(Math.pow(x.doubleValue(), y.doubleValue()));
            }
            if (n.equals("sqrt")) {
                BigDecimal x = Db.number(a[0]);
                return x == null ? null : BigDecimal.valueOf(Math.sqrt(x.doubleValue()));
            }
            if (n.equals("sign")) {
                BigDecimal x = Db.number(a[0]);
                return x == null ? null : BigDecimal.valueOf(x.signum());
            }
            if (n.equals("greatest") || n.equals("least")) {
                Object best = null;
                for (Object v : a) {
                    if (v == null) {
                        continue;
                    }
                    if (best == null) {
                        best = v;
                        continue;
                    }
                    Integer c = compare(v, best);
                    if (c != null && ((n.equals("greatest") && c.intValue() > 0) || (n.equals("least") && c.intValue() < 0))) {
                        best = v;
                    }
                }
                return best;
            }
            if (n.equals("to_char")) {
                return toChar(a);
            }
            if (n.equals("to_date")) {
                return toDate(a);
            }
            if (n.equals("to_number")) {
                BigDecimal b = Db.number(a[0]);
                if (b == null) {
                    throw new SqlException("ORA-01722", "invalid number");
                }
                return b;
            }
            if (n.equals("to_char_number")) {
                return Db.text(a[0]);
            }
            if (n.equals("sysdate") || n.equals("systimestamp") || n.equals("current_date")) {
                return new Db.DateVal(System.currentTimeMillis());
            }
            if (n.equals("user")) {
                return "STUDENT";
            }
            if (n.equals("nextval")) {
                Db.Sequence s = current.sequences.get(Db.text(a[0]).toUpperCase(Locale.ROOT));
                if (s == null) {
                    throw new SqlException("ORA-02289", "sequence does not exist");
                }
                s.current = s.next;
                s.next = s.next.add(s.increment);
                return s.current;
            }
            throw new SqlException("ORA-00904", "invalid identifier \"" + name + "\"");
        }

        static String toChar(Object[] a) {
            if (a[0] == null) {
                return null;
            }
            String fmt = a.length > 1 && a[1] != null ? Db.text(a[1]) : null;
            if (a[0] instanceof Db.DateVal) {
                return ((Db.DateVal) a[0]).format(fmt);
            }
            BigDecimal b = Db.number(a[0]);
            if (b != null) {
                if (fmt == null) {
                    return Db.text(b);
                }
                String f = fmt;
                if (f.indexOf(',') >= 0) {
                    java.text.DecimalFormat df = new java.text.DecimalFormat(f.replace('9', '0').replace('0', '0'));
                    try {
                        return df.format(b);
                    } catch (RuntimeException e) {
                        return Db.text(b);
                    }
                }
                return b.setScale(Math.max(0, f.length() - f.indexOf('.') - 1), RoundingMode.HALF_UP).toPlainString();
            }
            return Db.text(a[0]);
        }

        static Db.DateVal toDate(Object[] a) {
            if (a[0] == null) {
                return null;
            }
            String s = Db.text(a[0]).trim();
            String fmt = a.length > 1 && a[1] != null ? Db.text(a[1]) : null;
            if (fmt != null) {
                try {
                    SimpleDateFormat f = new SimpleDateFormat(Db.oracleDateFormat(fmt));
                    f.setLenient(true);
                    return new Db.DateVal(f.parse(s).getTime());
                } catch (ParseException e) {
                    throw new SqlException("ORA-01843", "not a valid month");
                }
            }
            Db.DateVal d = asDate(s);
            if (d == null) {
                throw new SqlException("ORA-01861", "literal does not match format string");
            }
            return d;
        }
    }
}
