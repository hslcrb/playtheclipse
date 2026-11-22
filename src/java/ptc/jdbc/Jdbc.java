package ptc.jdbc;

import java.lang.reflect.InvocationHandler;
import java.lang.reflect.Method;
import java.lang.reflect.Proxy;
import java.math.BigDecimal;
import java.sql.Connection;
import java.sql.Driver;
import java.sql.DriverManager;
import java.sql.DriverPropertyInfo;
import java.sql.ResultSet;
import java.sql.ResultSetMetaData;
import java.sql.SQLException;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;
import java.util.logging.Logger;

import ptc.db.Db;
import ptc.db.SqlEngine;

/**
 * Educational Oracle thin style JDBC driver. It is a real java.sql.Driver
 * implementation backed by the same in browser database engine that the SQL
 * Scrapbook uses, so a Java program running in the browser gets and modifies
 * the identical STUDENT, COURSE, ENROLL, EMP, DEPT and SALGRADE tables.
 */
public class Jdbc implements Driver {

    public static final String PREFIX = "jdbc:oracle:thin:@";

    private static boolean registered;

    public static synchronized void register() {
        if (registered) {
            return;
        }
        try {
            DriverManager.registerDriver(new Jdbc());
            registered = true;
        } catch (SQLException e) {
            throw new IllegalStateException(e);
        }
    }

    public Connection connect(String url, Properties info) throws SQLException {
        if (!acceptsURL(url)) {
            return null;
        }
        return ConnectionHandler.create(url, info);
    }

    public boolean acceptsURL(String url) {
        return url != null && url.toLowerCase().startsWith("jdbc:oracle");
    }

    public DriverPropertyInfo[] getPropertyInfo(String url, Properties info) {
        return new DriverPropertyInfo[0];
    }

    public int getMajorVersion() {
        return 11;
    }

    public int getMinorVersion() {
        return 2;
    }

    public boolean jdbcCompliant() {
        return false;
    }

    public Logger getParentLogger() {
        return Logger.getLogger("ptc.jdbc");
    }

    static SQLException ora(String code, String msg) {
        return new SQLException(code + ": " + msg, code, parseCode(code));
    }

    static int parseCode(String code) {
        try {
            return Integer.parseInt(code.substring(4));
        } catch (RuntimeException e) {
            return 0;
        }
    }

    static Object convertStatementResult(Db.Result r, boolean wantResultSet, String sql) throws SQLException {
        long count = r.updateCount;
        if (wantResultSet) {
            return ResultSetHandler.create(r);
        }
        return Integer.valueOf((int) count);
    }

    public static final class ConnectionHandler implements InvocationHandler {
        private final String url;
        private boolean autoCommit = true;
        private boolean closed;

        private ConnectionHandler(String url) {
            this.url = url;
        }

        static Connection create(String url, Properties info) {
            return (Connection) Proxy.newProxyInstance(Jdbc.class.getClassLoader(), new Class<?>[] {Connection.class}, new ConnectionHandler(url));
        }

        public Object invoke(Object proxy, Method method, Object[] args) throws Throwable {
            String n = method.getName();
            if (n.equals("toString")) {
                return "oracle.jdbc.driver.T4CConnection@" + Integer.toHexString(hashCode());
            }
            if (n.equals("hashCode")) {
                return Integer.valueOf(hashCode());
            }
            if (n.equals("equals")) {
                return Boolean.valueOf(proxy == args[0]);
            }
            if (n.equals("createStatement")) {
                int type = args != null && args.length > 1 && args[1] instanceof Integer ? ((Integer) args[1]).intValue() : 1003;
                int concurrency = args != null && args.length > 2 && args[2] instanceof Integer ? ((Integer) args[2]).intValue() : 1007;
                return StatementHandler.create(this, null, type, concurrency);
            }
            if (n.equals("prepareStatement")) {
                String sql = (String) args[0];
                return StatementHandler.create(this, sql, 1003, 1007);
            }
            if (n.equals("close")) {
                closed = true;
                return null;
            }
            if (n.equals("isClosed")) {
                return Boolean.valueOf(closed);
            }
            if (n.equals("setAutoCommit")) {
                autoCommit = ((Boolean) args[0]).booleanValue();
                return null;
            }
            if (n.equals("getAutoCommit")) {
                return Boolean.valueOf(autoCommit);
            }
            if (n.equals("commit") || n.equals("rollback")) {
                return null;
            }
            if (n.equals("getCatalog")) {
                return "XE";
            }
            if (n.equals("setCatalog") || n.equals("setReadOnly") || n.equals("setTransactionIsolation") || n.equals("setHoldability")) {
                return null;
            }
            if (n.equals("isReadOnly")) {
                return Boolean.FALSE;
            }
            if (n.equals("getTransactionIsolation")) {
                return Integer.valueOf(Connection.TRANSACTION_READ_COMMITTED);
            }
            if (n.equals("isValid")) {
                return Boolean.valueOf(!closed);
            }
            if (n.equals("getSchema")) {
                return "STUDENT";
            }
            if (n.equals("getMetaData")) {
                return Jdbc.metaDataProxy();
            }
            if (n.equals("unwrap")) {
                return proxy;
            }
            if (n.equals("isWrapperFor")) {
                return Boolean.FALSE;
            }
            return defaultValue(method);
        }
    }

    public static final class StatementHandler implements InvocationHandler {
        private final ConnectionHandler connection;
        private final String originalSql;
        private final Map<Integer, Object> params = new HashMap<Integer, Object>();
        private Db.Result lastResult;
        private boolean closed;
        private int maxRows;

        private StatementHandler(ConnectionHandler c, String sql) {
            this.connection = c;
            this.originalSql = sql;
        }

        static java.sql.Statement create(ConnectionHandler c, String sql, int type, int concurrency) {
            boolean prepared = sql != null;
            Class<?> iface = prepared ? java.sql.PreparedStatement.class : java.sql.Statement.class;
            return (java.sql.Statement) Proxy.newProxyInstance(Jdbc.class.getClassLoader(), new Class<?>[] {iface}, new StatementHandler(c, sql));
        }

        String boundSql() {
            if (originalSql == null) {
                return null;
            }
            StringBuilder out = new StringBuilder();
            int p = 1;
            for (int i = 0; i < originalSql.length(); i++) {
                char ch = originalSql.charAt(i);
                if (ch == '\'') {
                    out.append(ch);
                    i++;
                    while (i < originalSql.length()) {
                        char d = originalSql.charAt(i);
                        out.append(d);
                        if (d == '\'') {
                            break;
                        }
                        i++;
                    }
                    continue;
                }
                if (ch == '?') {
                    out.append(literal(params.get(Integer.valueOf(p++))));
                } else {
                    out.append(ch);
                }
            }
            return out.toString();
        }

        static String literal(Object v) {
            if (v == null) {
                return "NULL";
            }
            if (v instanceof Number) {
                return v.toString();
            }
            if (v instanceof Boolean) {
                return ((Boolean) v).booleanValue() ? "'Y'" : "'N'";
            }
            if (v instanceof java.util.Date) {
                java.text.SimpleDateFormat f = new java.text.SimpleDateFormat("yyyy-MM-dd HH:mm:ss");
                return "TO_DATE('" + f.format((java.util.Date) v) + "','YYYY-MM-DD HH24:MI:SS')";
            }
            String s = String.valueOf(v).replace("'", "''");
            return "'" + s + "'";
        }

        boolean looksLikeQuery(String sql) {
            String s = SqlEngine.stripComments(sql).trim().toLowerCase();
            return s.startsWith("select") || s.startsWith("with");
        }

        Db.Result run(String sql) throws SQLException {
            Db db = Jdbc.currentDb();
            try {
                Db.Result r = new SqlEngine().execute(db, sql);
                if (maxRows > 0 && r.rows.size() > maxRows) {
                    List<Object[]> cut = new ArrayList<Object[]>(r.rows.subList(0, maxRows));
                    r.rows.clear();
                    r.rows.addAll(cut);
                }
                lastResult = r;
                return r;
            } catch (SqlEngine.SqlException e) {
                throw ora(e.code, e.getMessage().substring(Math.min(e.getMessage().length(), e.code.length() + 2)));
            }
        }

        public Object invoke(Object proxy, Method method, Object[] args) throws Throwable {
            String n = method.getName();
            if (n.equals("toString")) {
                return originalSql != null ? "OraclePreparedStatement: " + originalSql : "OracleStatement";
            }
            if (n.equals("hashCode")) {
                return Integer.valueOf(hashCode());
            }
            if (n.equals("equals")) {
                return Boolean.valueOf(proxy == args[0]);
            }
            if (n.startsWith("set") && args != null && args.length >= 2 && args[0] instanceof Integer) {
                if (n.equals("setMaxRows")) {
                    maxRows = ((Integer) args[0]).intValue();
                    return null;
                }
                params.put((Integer) args[0], args[1]);
                return null;
            }
            if (n.equals("setNull") && args[0] instanceof Integer) {
                params.put((Integer) args[0], null);
                return null;
            }
            if (n.equals("clearParameters")) {
                params.clear();
                return null;
            }
            if (n.equals("executeQuery")) {
                String sql = args != null && args.length > 0 && args[0] instanceof String ? (String) args[0] : boundSql();
                Db.Result r = run(sql);
                return ResultSetHandler.create(r);
            }
            if (n.equals("executeUpdate")) {
                String sql = args != null && args.length > 0 && args[0] instanceof String ? (String) args[0] : boundSql();
                Db.Result r = run(sql);
                return Integer.valueOf((int) r.updateCount);
            }
            if (n.equals("execute")) {
                String sql = args != null && args.length > 0 && args[0] instanceof String ? (String) args[0] : boundSql();
                Db.Result r = run(sql);
                if (looksLikeQuery(sql)) {
                    return Boolean.TRUE;
                }
                return Boolean.FALSE;
            }
            if (n.equals("getResultSet")) {
                return lastResult == null ? null : ResultSetHandler.create(lastResult);
            }
            if (n.equals("getUpdateCount")) {
                return Integer.valueOf(lastResult == null ? -1 : (int) lastResult.updateCount);
            }
            if (n.equals("close")) {
                closed = true;
                return null;
            }
            if (n.equals("isClosed")) {
                return Boolean.valueOf(closed);
            }
            if (n.equals("getConnection")) {
                return ConnectionHandler.create("jdbc:oracle:thin:@localhost:1521:xe", null);
            }
            if (n.equals("getGeneratedKeys")) {
                return ResultSetHandler.create(new Db.Result());
            }
            if (n.equals("addBatch") || n.equals("clearBatch")) {
                return null;
            }
            if (n.equals("executeBatch")) {
                return new int[0];
            }
            if (n.equals("getMaxRows")) {
                return Integer.valueOf(maxRows);
            }
            return defaultValue(method);
        }
    }

    public static final class ResultSetHandler implements InvocationHandler {
        private final Db.Result result;
        private int cursor = -1;
        private boolean wasNull;

        private ResultSetHandler(Db.Result r) {
            this.result = r;
        }

        static ResultSet create(Db.Result r) {
            return (ResultSet) Proxy.newProxyInstance(Jdbc.class.getClassLoader(), new Class<?>[] {ResultSet.class}, new ResultSetHandler(r));
        }

        int column(String label) throws SQLException {
            for (int i = 0; i < result.columns.size(); i++) {
                if (result.columns.get(i).equalsIgnoreCase(label)) {
                    return i;
                }
            }
            throw ora("ORA-17006", "invalid column name: " + label);
        }

        Object value(int col) throws SQLException {
            if (cursor < 0 || cursor >= result.rows.size()) {
                throw ora("ORA-17001", "result set not positioned on a row");
            }
            if (col < 1 || col > result.columns.size()) {
                throw ora("ORA-17005", "invalid column index: " + col);
            }
            Object v = result.rows.get(cursor)[col - 1];
            wasNull = v == null;
            return v;
        }

        String string(int col) throws SQLException {
            Object v = value(col);
            if (v == null) {
                return null;
            }
            if (v instanceof Db.DateVal) {
                return ((Db.DateVal) v).format("YYYY-MM-DD HH24:MI:SS").substring(0, 10);
            }
            return Db.text(v);
        }

        public Object invoke(Object proxy, Method method, Object[] args) throws Throwable {
            String n = method.getName();
            if (n.equals("toString")) {
                return "OracleResultSet";
            }
            if (n.equals("hashCode")) {
                return Integer.valueOf(hashCode());
            }
            if (n.equals("equals")) {
                return Boolean.valueOf(proxy == args[0]);
            }
            if (n.equals("next")) {
                if (cursor + 1 < result.rows.size()) {
                    cursor++;
                    return Boolean.TRUE;
                }
                cursor = result.rows.size();
                return Boolean.FALSE;
            }
            if (n.equals("previous") || n.equals("first") || n.equals("beforeFirst")) {
                cursor = -1;
                return null;
            }
            if (n.equals("close")) {
                return null;
            }
            if (n.equals("isClosed")) {
                return Boolean.FALSE;
            }
            if (n.equals("getRow")) {
                return Integer.valueOf(cursor + 1);
            }
            if (n.equals("isBeforeFirst")) {
                return Boolean.valueOf(cursor < 0);
            }
            if (n.equals("getMetaData")) {
                return Jdbc.resultMetaData(result);
            }
            if (n.equals("findColumn")) {
                return Integer.valueOf(column(String.valueOf(args[0])) + 1);
            }
            if (n.equals("wasNull")) {
                return Boolean.valueOf(wasNull);
            }
            int col = -1;
            if (args != null && args.length > 0 && args[0] instanceof Integer) {
                col = ((Integer) args[0]).intValue();
            } else if (args != null && args.length > 0 && args[0] instanceof String) {
                col = column((String) args[0]) + 1;
            }
            if (n.equals("getString") || n.equals("getNString")) {
                return string(col);
            }
            if (n.equals("getObject")) {
                Object v = value(col);
                if (v instanceof Db.DateVal) {
                    return new java.sql.Date(((Db.DateVal) v).millis);
                }
                if (v instanceof BigDecimal) {
                    return v;
                }
                return v;
            }
            if (n.equals("getInt") || n.equals("getShort") || n.equals("getByte")) {
                BigDecimal b = Db.number(value(col));
                return Integer.valueOf(b == null ? 0 : b.intValue());
            }
            if (n.equals("getLong")) {
                BigDecimal b = Db.number(value(col));
                return Long.valueOf(b == null ? 0 : b.longValue());
            }
            if (n.equals("getDouble") || n.equals("getFloat")) {
                BigDecimal b = Db.number(value(col));
                return Double.valueOf(b == null ? 0 : b.doubleValue());
            }
            if (n.equals("getBigDecimal")) {
                return Db.number(value(col));
            }
            if (n.equals("getBoolean")) {
                Object v = value(col);
                if (v instanceof BigDecimal) {
                    return Boolean.valueOf(((BigDecimal) v).signum() != 0);
                }
                return Boolean.valueOf(v != null && Db.text(v).equalsIgnoreCase("Y"));
            }
            if (n.equals("getDate")) {
                Object v = value(col);
                if (v instanceof Db.DateVal) {
                    return new java.sql.Date(((Db.DateVal) v).millis);
                }
                if (v instanceof String) {
                    Db.DateVal d = SqlEngine.asDate(v);
                    return d == null ? null : new java.sql.Date(d.millis);
                }
                return null;
            }
            if (n.equals("getTimestamp")) {
                Object v = value(col);
                if (v instanceof Db.DateVal) {
                    return new java.sql.Timestamp(((Db.DateVal) v).millis);
                }
                return null;
            }
            if (n.equals("getMetaData")) {
                return Jdbc.resultMetaData(result);
            }
            return defaultValue(method);
        }
    }

    static Object metaDataProxy() {
        return Proxy.newProxyInstance(Jdbc.class.getClassLoader(), new Class<?>[] {java.sql.DatabaseMetaData.class}, new InvocationHandler() {
            public Object invoke(Object proxy, Method method, Object[] args) {
                String n = method.getName();
                if (n.equals("getDatabaseProductName")) {
                    return "Oracle";
                }
                if (n.equals("getDatabaseProductVersion")) {
                    return "Oracle Database 11g Express Edition Release 11.2.0.2.0";
                }
                if (n.equals("getDriverName")) {
                    return "Oracle JDBC driver (PlayTheClipse browser build)";
                }
                if (n.equals("getDriverVersion")) {
                    return "11.2.0.2.0";
                }
                if (n.equals("getUserName")) {
                    return "STUDENT";
                }
                if (n.equals("getURL")) {
                    return "jdbc:oracle:thin:@localhost:1521:xe";
                }
                if (n.equals("toString")) {
                    return "DatabaseMetaData";
                }
                return defaultValue(method);
            }
        });
    }

    static Object resultMetaData(final Db.Result r) {
        return Proxy.newProxyInstance(Jdbc.class.getClassLoader(), new Class<?>[] {ResultSetMetaData.class}, new InvocationHandler() {
            public Object invoke(Object proxy, Method method, Object[] args) {
                String n = method.getName();
                if (n.equals("getColumnCount")) {
                    return Integer.valueOf(r.columns.size());
                }
                if (n.equals("getColumnName") || n.equals("getColumnLabel")) {
                    return r.columns.get(((Integer) args[0]).intValue() - 1);
                }
                if (n.equals("getColumnType")) {
                    return Integer.valueOf(java.sql.Types.VARCHAR);
                }
                if (n.equals("getColumnTypeName")) {
                    return "VARCHAR2";
                }
                if (n.equals("getColumnClassName")) {
                    return "java.lang.String";
                }
                if (n.equals("getTableName")) {
                    return "";
                }
                if (n.equals("toString")) {
                    return "ResultSetMetaData";
                }
                return defaultValue(method);
            }
        });
    }

    static Object defaultValue(Method method) {
        Class<?> t = method.getReturnType();
        if (!t.isPrimitive()) {
            return null;
        }
        if (t == boolean.class) {
            return Boolean.FALSE;
        }
        if (t == int.class) {
            return Integer.valueOf(0);
        }
        if (t == long.class) {
            return Long.valueOf(0);
        }
        if (t == double.class) {
            return Double.valueOf(0);
        }
        if (t == float.class) {
            return Float.valueOf(0);
        }
        if (t == short.class) {
            return Short.valueOf((short) 0);
        }
        if (t == byte.class) {
            return Byte.valueOf((byte) 0);
        }
        if (t == char.class) {
            return Character.valueOf('\0');
        }
        return null;
    }

    // The runner sets the current database before user code starts.
    private static Db currentDb;

    public static void setCurrentDb(Db db) {
        currentDb = db;
    }

    public static Db currentDb() {
        if (currentDb == null) {
            currentDb = Db.fromJson(null);
        }
        return currentDb;
    }
}
