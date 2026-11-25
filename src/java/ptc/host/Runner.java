package ptc.host;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.PrintStream;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.lang.reflect.Constructor;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.net.URL;
import java.net.URLClassLoader;
import java.security.Permission;
import java.util.ArrayList;
import java.util.Enumeration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.jar.JarEntry;
import java.util.jar.JarOutputStream;

import javax.servlet.http.Cookie;

import ptc.db.Db;
import ptc.db.Seed;
import ptc.db.SqlEngine;
import ptc.jdbc.Jdbc;
import ptc.util.Json;
import ptc.web.JspServlet;
import ptc.web.WebContext;
import ptc.web.WebRequest;
import ptc.web.WorkspaceFiles;
import ptc.web.WebResponse;
import ptc.web.WebSession;

/**
 * Single entry point for every action PlayTheClipse performs inside the
 * browser JVM: compiling with ECJ, running a main class, executing SQL,
 * serving a servlet or a page compiled from JSP. All state lives in the
 * CheerpJ file system, so reloading the page keeps the student database.
 */
public final class Runner {

    static String base() {
        String b = System.getProperty("ptc.base");
        return b == null ? "/files/ptc" : b;
    }

    static String requestPath() {
        String p = System.getProperty("ptc.req");
        return p == null ? "/str/ptc-req.json" : p;
    }

    static File file(String rel) {
        return new File(base(), rel);
    }

    public static void main(String[] args) {
        Map<String, Object> resp = new LinkedHashMap<String, Object>();
        String mode = args != null && args.length > 0 ? args[0] : "sql";
        try {
            String text = readText(requestPath());
            Map<String, Object> req = text.trim().length() == 0
                    ? new LinkedHashMap<String, Object>()
                    : Json.parseObject(text);
            if (!req.containsKey("mode")) {
                req.put("mode", mode);
            }
            if ("compile".equals(mode)) {
                resp = compile(req);
            } else if ("run".equals(mode)) {
                resp = run(req);
            } else if ("sql".equals(mode)) {
                resp = sql(req);
            } else if ("web".equals(mode)) {
                resp = web(req);
            } else if ("dbinfo".equals(mode)) {
                resp = dbinfo(req);
            } else if ("resetdb".equals(mode)) {
                Db db = Seed.create();
                saveDb(db);
                resp.put("ok", Boolean.TRUE);
                resp.put("message", "Student database reset.");
            } else {
                resp.put("ok", Boolean.FALSE);
                resp.put("error", "unknown mode " + mode);
            }
        } catch (Throwable t) {
            resp = new LinkedHashMap<String, Object>();
            resp.put("ok", Boolean.FALSE);
            resp.put("error", describe(t));
            resp.put("stack", stackOf(t));
        }
        writeText(file("resp.json"), Json.write(resp));
        System.exit(0);
    }

    // ------------------------------------------------------------- utilities

    static String readText(String path) throws IOException {
        File f = new File(path);
        if (!f.exists()) {
            return "";
        }
        InputStream in = new FileInputStream(f);
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        int n;
        while ((n = in.read(buf)) > 0) {
            out.write(buf, 0, n);
        }
        in.close();
        return new String(out.toByteArray(), "UTF-8");
    }

    static void writeText(File f, String text) {
        try {
            File dir = f.getParentFile();
            if (dir != null && !dir.exists()) {
                dir.mkdirs();
            }
            OutputStream out = new FileOutputStream(f);
            out.write(text.getBytes("UTF-8"));
            out.close();
        } catch (IOException e) {
            System.out.println("[ptc] cannot write " + f + ": " + e);
        }
    }

    static Db loadDb() {
        try {
            String text = readText(new File(base(), "db.json").getPath());
            Db db = Db.fromJson(text);
            if (db.tables.isEmpty()) {
                db = Seed.create();
                saveDb(db);
            }
            return db;
        } catch (RuntimeException e) {
            Db db = Seed.create();
            saveDb(db);
            return db;
        } catch (IOException e) {
            Db db = Seed.create();
            saveDb(db);
            return db;
        }
    }

    static void saveDb(Db db) {
        writeText(file("db.json"), db.toJson());
    }

    static String describe(Throwable t) {
        String m = t.getClass().getName();
        String msg = t.getMessage();
        if (t instanceof SqlEngine.SqlException) {
            return msg;
        }
        return msg == null ? m : m + ": " + msg;
    }

    static String stackOf(Throwable t) {
        StringWriter sw = new StringWriter();
        t.printStackTrace(new PrintWriter(sw));
        return sw.toString();
    }

    static String userStack(Throwable t) {
        StackTraceElement[] st = t.getStackTrace();
        StringBuilder b = new StringBuilder();
        b.append(t.getClass().getName());
        if (t.getMessage() != null) {
            b.append(": ").append(t.getMessage());
        }
        for (StackTraceElement e : st) {
            String c = e.getClassName();
            if (c.startsWith("java.") || c.startsWith("jdk.") || c.startsWith("sun.") || c.startsWith("ptc.host") || c.startsWith("java.lang.reflect")) {
                break;
            }
            b.append("\n\tat ").append(e.toString());
        }
        Throwable cause = t.getCause();
        if (cause != null && cause != t) {
            b.append("\nCaused by: ").append(userStack(cause));
        }
        return b.toString();
    }

    @SuppressWarnings("unchecked")
    static List<Object> list(Map<String, Object> req, String key) {
        Object o = req.get(key);
        return o instanceof List ? (List<Object>) o : new ArrayList<Object>();
    }

    // -------------------------------------------------------------- compile

    static Map<String, Object> compile(Map<String, Object> req) {
        Map<String, Object> resp = new LinkedHashMap<String, Object>();
        long t0 = System.currentTimeMillis();
        List<String> files = new ArrayList<String>();
        String srcDir = new File(base(), "src").getPath();
        for (Object o : list(req, "sources")) {
            Map<String, Object> s = (Map<String, Object>) o;
            String path = Json.str(s, "path", "src/Main.java");
            String text = Json.str(s, "text", "");
            File f = new File(base(), path);
            writeText(f, text);
            files.add(f.getPath());
        }
        File bin = file("bin");
        deleteTree(bin);
        bin.mkdirs();
        String cp = Json.str(req, "classpath", "/app/vendor/ptc-host.jar");
        List<String> args = new ArrayList<String>();
        args.add("-source");
        args.add("1.8");
        args.add("-target");
        args.add("1.8");
        args.add("-encoding");
        args.add("UTF-8");
        args.add("-nowarn");
        args.add("-proc:none");
        args.add("-d");
        args.add(bin.getPath());
        args.add("-classpath");
        args.add(cp);
        File logFile = file("ecj.xml");
        if (logFile.exists()) {
            logFile.delete();
        }
        args.add("-log");
        args.add(logFile.getPath());
        args.addAll(files);

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        PrintStream ps = new PrintStream(out, true);
        PrintStream oldOut = System.out;
        PrintStream oldErr = System.err;
        boolean ok;
        String raw;
        try {
            System.setOut(ps);
            System.setErr(ps);
            ok = runEcj(args.toArray(new String[0]));
        } catch (Throwable t) {
            ok = false;
            System.setOut(oldOut);
            System.setErr(oldErr);
            resp.put("ok", Boolean.FALSE);
            resp.put("error", describe(t));
            resp.put("stack", stackOf(t));
            return resp;
        } finally {
            System.setOut(oldOut);
            System.setErr(oldErr);
        }
        ps.flush();
        raw = out.toString();
        resp.put("compilerOutput", raw);
        List<Object> diags = parseLog(logFile);
        resp.put("diagnostics", diags);
        resp.put("ok", Boolean.valueOf(ok));
        resp.put("classes", jarOf(bin));
        resp.put("compileMs", Long.valueOf(System.currentTimeMillis() - t0));
        return resp;
    }

    static boolean runEcj(String[] args) throws Exception {
        Class<?> main = Class.forName("org.eclipse.jdt.internal.compiler.batch.Main");
        Constructor<?> ctor = null;
        try {
            ctor = main.getConstructor(PrintWriter.class, PrintWriter.class, Boolean.TYPE);
        } catch (NoSuchMethodException e) {
            ctor = main.getConstructor(PrintWriter.class, PrintWriter.class, Boolean.TYPE, Map.class, Object.class);
        }
        PrintWriter sink = new PrintWriter(new StringWriter());
        Object instance;
        if (ctor.getParameterTypes().length == 3) {
            instance = ctor.newInstance(sink, sink, Boolean.FALSE);
        } else {
            instance = ctor.newInstance(sink, sink, Boolean.FALSE, null, null);
        }
        Method compile = main.getMethod("compile", String[].class);
        Object r = compile.invoke(instance, (Object) args);
        return r instanceof Boolean && ((Boolean) r).booleanValue();
    }

    static void deleteTree(File f) {
        if (f == null || !f.exists()) {
            return;
        }
        if (f.isDirectory()) {
            File[] kids = f.listFiles();
            if (kids != null) {
                for (File k : kids) {
                    deleteTree(k);
                }
            }
        }
        f.delete();
    }

    static List<Object> jarOf(File bin) {
        List<String> names = new ArrayList<String>();
        File jar = file("classes.jar");
        if (jar.exists()) {
            jar.delete();
        }
        List<Object> result = new ArrayList<Object>();
        try {
            JarOutputStream out = new JarOutputStream(new FileOutputStream(jar));
            addToJar(bin, "", out, names);
            out.close();
            for (String n : names) {
                result.add(n);
            }
        } catch (IOException e) {
            result.add("ERROR " + e);
        }
        return result;
    }

    static void addToJar(File dir, String prefix, JarOutputStream out, List<String> names) throws IOException {
        File[] kids = dir.listFiles();
        if (kids == null) {
            return;
        }
        for (File k : kids) {
            if (k.isDirectory()) {
                addToJar(k, prefix + k.getName() + "/", out, names);
            } else {
                String entry = prefix + k.getName();
                out.putNextEntry(new JarEntry(entry));
                InputStream in = new FileInputStream(k);
                byte[] buf = new byte[8192];
                int n;
                while ((n = in.read(buf)) > 0) {
                    out.write(buf, 0, n);
                }
                in.close();
                out.closeEntry();
                if (entry.endsWith(".class")) {
                    names.add(entry.substring(0, entry.length() - 6).replace('/', '.'));
                }
            }
        }
    }

    /**
     * ECJ writes an XML log; we turn the problem entries into the diagnostics
     * that the Problems view and the editor markers show.
     */
    static List<Object> parseLog(File log) {
        List<Object> out = new ArrayList<Object>();
        String text;
        try {
            text = readText(log.getPath());
        } catch (IOException e) {
            return out;
        }
        if (text.length() == 0) {
            return out;
        }
        int idx = 0;
        while (true) {
            int start = text.indexOf("<problem ", idx);
            if (start < 0) {
                break;
            }
            int tagEnd = text.indexOf('>', start);
            if (tagEnd < 0) {
                break;
            }
            String tag = text.substring(start, tagEnd);
            boolean selfClose = tag.endsWith("/");
            String sev = attr(tag, "severity");
            Map<String, Object> d = new LinkedHashMap<String, Object>();
            d.put("severity", sev == null ? "ERROR" : ("WARNING".equalsIgnoreCase(sev) ? "WARNING" : "ERROR"));
            d.put("line", Integer.valueOf(num(attr(tag, "line"), 1)));
            d.put("charStart", Integer.valueOf(num(attr(tag, "charStart"), 0)));
            d.put("charEnd", Integer.valueOf(num(attr(tag, "charEnd"), 0)));
            String message = attr(tag, "message");
            String path = null;
            if (!selfClose) {
                int pEnd = text.indexOf("</problem>", tagEnd);
                if (pEnd < 0) {
                    pEnd = text.length();
                }
                String inner = text.substring(tagEnd, pEnd);
                if (message == null) {
                    int mv = inner.indexOf("<message");
                    if (mv >= 0) {
                        int me = inner.indexOf('>', mv);
                        message = attr(inner.substring(mv, me + 1), "value");
                    }
                }
                idx = pEnd + 10;
            } else {
                idx = tagEnd + 1;
            }
            int src = text.lastIndexOf("<source ", start);
            if (src >= 0) {
                int sTagEnd = text.indexOf('>', src);
                if (sTagEnd > src) {
                    path = attr(text.substring(src, sTagEnd), "path");
                }
            }
            if (path != null) {
                String b = new File(base(), "src").getPath();
                if (path.startsWith(b + File.separator)) {
                    path = "src/" + path.substring(b.length() + 1);
                }
            }
            d.put("file", path == null ? "src" : path);
            if (message == null) {
                message = "Compilation problem";
            }
            d.put("message", unescape(message));
            out.add(d);
        }
        return out;
    }

    static String unescape(String s) {
        return s.replace("&lt;", "<").replace("&gt;", ">").replace("&quot;", "\"").replace("&apos;", "'").replace("&amp;", "&");
    }

    static String attr(String tag, String name) {
        String needle = name + "=\"";
        int i = tag.indexOf(needle);
        if (i < 0) {
            return null;
        }
        int s = i + needle.length();
        int e = tag.indexOf('"', s);
        return e < 0 ? null : tag.substring(s, e);
    }

    static int num(String v, int def) {
        if (v == null) {
            return def;
        }
        try {
            return Integer.parseInt(v.trim());
        } catch (NumberFormatException e) {
            return def;
        }
    }

    // ------------------------------------------------------------------ run

    @SuppressWarnings("unchecked")
    static Map<String, Object> run(Map<String, Object> req) {
        Map<String, Object> resp = new LinkedHashMap<String, Object>();
        Map<String, Object> comp;
        if (req.get("sources") != null) {
            comp = compile(req);
            resp.put("diagnostics", comp.get("diagnostics"));
            if (!Boolean.TRUE.equals(comp.get("ok"))) {
                resp.put("ok", Boolean.FALSE);
                resp.put("phase", "compile");
                resp.put("compilerOutput", comp.get("compilerOutput"));
                resp.put("error", "Compilation failed.");
                return resp;
            }
        }
        Db db = loadDb();
        Jdbc.setCurrentDb(db);
        Jdbc.register();
        String className = Json.str(req, "mainClass", "Main");
        String stdin = Json.str(req, "stdin", "");
        List<Object> argList = list(req, "args");
        String[] progArgs = new String[argList.size()];
        for (int i = 0; i < progArgs.length; i++) {
            progArgs[i] = String.valueOf(argList.get(i));
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ByteArrayOutputStream err = new ByteArrayOutputStream();
        PrintStream psOut = new PrintStream(out, true);
        PrintStream psErr = new PrintStream(err, true);
        PrintStream oldOut = System.out;
        PrintStream oldErr = System.err;
        InputStream oldIn = System.in;
        int exit = 0;
        String exception = null;
        long t0 = System.currentTimeMillis();
        installExitGuard();
        try {
            System.setOut(psOut);
            System.setErr(psErr);
            System.setIn(new ByteArrayInputStream(stdin.getBytes("UTF-8")));
            Class<?> c = loader().loadClass(className);
            Method m = c.getMethod("main", String[].class);
            m.invoke(null, (Object) progArgs);
        } catch (InvocationTargetException e) {
            Throwable t = e.getTargetException();
            if (t instanceof ExitTrapped) {
                exit = ((ExitTrapped) t).code;
            } else {
                exception = userStack(t);
                exit = 1;
            }
        } catch (ClassNotFoundException e) {
            exception = "java.lang.ClassNotFoundException: " + className;
            exit = 1;
        } catch (Throwable t) {
            if (t instanceof ExitTrapped) {
                exit = ((ExitTrapped) t).code;
            } else {
                exception = userStack(t);
                exit = 1;
            }
        } finally {
            psOut.flush();
            psErr.flush();
            System.setOut(oldOut);
            System.setErr(oldErr);
            System.setIn(oldIn);
        }
        saveDb(db);
        resp.put("ok", Boolean.valueOf(exception == null));
        resp.put("stdout", out.toString());
        resp.put("stderr", err.toString());
        resp.put("exit", Integer.valueOf(exit));
        if (exception != null) {
            resp.put("exception", exception);
            resp.put("error", exception);
        }
        resp.put("runMs", Long.valueOf(System.currentTimeMillis() - t0));
        resp.put("tables", tableStats(db));
        return resp;
    }

    static URLClassLoader loader() {
        try {
            File jar = file("classes.jar");
            return new URLClassLoader(new URL[] {jar.toURI().toURL()}, Runner.class.getClassLoader());
        } catch (Exception e) {
            throw new IllegalStateException(e);
        }
    }

    static List<Object> tableStats(Db db) {
        List<Object> out = new ArrayList<Object>();
        for (Db.Table t : db.tables.values()) {
            out.add(t.name + ":" + t.rows.size());
        }
        return out;
    }

    // --- exit guard -------------------------------------------------------

    static class ExitTrapped extends RuntimeException {
        private static final long serialVersionUID = 1L;
        final int code;

        ExitTrapped(int code) {
            super("exit " + code);
            this.code = code;
        }
    }

    static boolean guardInstalled;

    @SuppressWarnings("removal")
    static void installExitGuard() {
        if (guardInstalled) {
            return;
        }
        try {
            SecurityManager sm = new SecurityManager() {
                public void checkPermission(Permission perm) {
                    // allow everything the sandbox needs
                }

                public void checkExit(int status) {
                    throw new ExitTrapped(status);
                }
            };
            System.setSecurityManager(sm);
            guardInstalled = true;
        } catch (Throwable ignored) {
            // the guard is best effort
        }
    }

    // ------------------------------------------------------------------ sql

    @SuppressWarnings("unchecked")
    static Map<String, Object> sql(Map<String, Object> req) {
        Map<String, Object> resp = new LinkedHashMap<String, Object>();
        Db db = loadDb();
        String script = Json.str(req, "sql", "");
        List<Object> results = new ArrayList<Object>();
        boolean ok = true;
        String error = null;
        for (String stmt : split(script)) {
            try {
                Db.Result r = new SqlEngine().execute(db, stmt);
                Map<String, Object> m = new LinkedHashMap<String, Object>();
                m.put("sql", stmt);
                m.put("ok", Boolean.TRUE);
                m.put("columns", r.columns);
                m.put("types", r.types);
                List<Object> rows = new ArrayList<Object>();
                for (Object[] row : r.rows) {
                    List<Object> cells = new ArrayList<Object>();
                    for (Object v : row) {
                        cells.add(Db.Result.plain(v));
                    }
                    rows.add(cells);
                }
                m.put("rows", rows);
                m.put("updateCount", Long.valueOf(r.updateCount));
                m.put("message", r.message);
                m.put("elapsedMs", Long.valueOf(r.elapsedMs));
                results.add(m);
            } catch (SqlEngine.SqlException e) {
                ok = false;
                error = e.getMessage();
                Map<String, Object> m = new LinkedHashMap<String, Object>();
                m.put("sql", stmt);
                m.put("ok", Boolean.FALSE);
                m.put("error", e.getMessage());
                m.put("code", e.code);
                results.add(m);
                break;
            }
        }
        saveDb(db);
        resp.put("ok", Boolean.valueOf(ok));
        resp.put("results", results);
        if (error != null) {
            resp.put("error", error);
        }
        resp.put("tables", tableStats(db));
        return resp;
    }

    /** Splits a SQL worksheet on semicolons that are outside strings and comments. */
    static List<String> split(String script) {
        List<String> out = new ArrayList<String>();
        StringBuilder cur = new StringBuilder();
        boolean inStr = false;
        String s = SqlEngine.stripComments(script);
        for (int i = 0; i < s.length(); i++) {
            char c = s.charAt(i);
            if (inStr) {
                cur.append(c);
                if (c == '\'') {
                    inStr = false;
                }
                continue;
            }
            if (c == '\'') {
                inStr = true;
                cur.append(c);
                continue;
            }
            if (c == ';') {
                String stmt = cur.toString().trim();
                if (stmt.length() > 0) {
                    out.add(stmt);
                }
                cur.setLength(0);
                continue;
            }
            cur.append(c);
        }
        String last = cur.toString().trim();
        if (last.length() > 0) {
            out.add(last);
        }
        return out;
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> dbinfo(Map<String, Object> req) {
        Map<String, Object> resp = new LinkedHashMap<String, Object>();
        Db db = loadDb();
        List<Object> tables = new ArrayList<Object>();
        for (Db.Table t : db.tables.values()) {
            Map<String, Object> tm = new LinkedHashMap<String, Object>();
            tm.put("name", t.name);
            tm.put("rows", Integer.valueOf(t.rows.size()));
            List<Object> cols = new ArrayList<Object>();
            for (Db.Column c : t.columns) {
                Map<String, Object> cm = new LinkedHashMap<String, Object>();
                cm.put("name", c.name);
                cm.put("type", c.describe());
                cm.put("primaryKey", Boolean.valueOf(c.primaryKey));
                cm.put("notNull", Boolean.valueOf(c.notNull));
                cols.add(cm);
            }
            tm.put("columns", cols);
            tables.add(tm);
        }
        List<Object> seqs = new ArrayList<Object>();
        for (Db.Sequence s : db.sequences.values()) {
            Map<String, Object> sm = new LinkedHashMap<String, Object>();
            sm.put("name", s.name);
            sm.put("next", s.next.toPlainString());
            seqs.add(sm);
        }
        resp.put("ok", Boolean.TRUE);
        resp.put("tables", tables);
        resp.put("sequences", seqs);
        return resp;
    }

    // ------------------------------------------------------------------ web

    @SuppressWarnings("unchecked")
    static Map<String, Object> web(Map<String, Object> req) {
        Map<String, Object> resp = new LinkedHashMap<String, Object>();
        Map<String, Object> comp;
        if (req.get("sources") != null) {
            comp = compile(req);
            resp.put("diagnostics", comp.get("diagnostics"));
            if (!Boolean.TRUE.equals(comp.get("ok"))) {
                resp.put("ok", Boolean.FALSE);
                resp.put("phase", "compile");
                resp.put("compilerOutput", comp.get("compilerOutput"));
                resp.put("error", "Compilation failed.");
                return resp;
            }
        }
        Map<String, Object> w = req.get("web") instanceof Map ? (Map<String, Object>) req.get("web") : new LinkedHashMap<String, Object>();
        Db db = loadDb();
        Jdbc.setCurrentDb(db);
        Jdbc.register();
        String className = Json.str(w, "className", Json.str(req, "mainClass", "Main"));
        String method = Json.str(w, "method", "GET");
        String uri = Json.str(w, "uri", "/app/");
        String query = Json.str(w, "query", "");
        String sessionId = Json.str(w, "sessionId", "");
        Map<String, String> sessions = SessionStore.load();

        WebRequest request = new WebRequest();
        request.setMethod(method);
        request.setRequestURI(uri);
        request.setQueryString(query.startsWith("?") ? query.substring(1) : query);
        request.parseQuery(query);
        Object body = w.get("body");
        if (body instanceof Map) {
            for (Map.Entry<String, Object> e : ((Map<String, Object>) body).entrySet()) {
                request.addParameter(e.getKey(), String.valueOf(e.getValue()));
            }
        }
        request.addHeader("Host", "localhost:8080");
        request.addHeader("User-Agent", "PlayTheClipse Browser/1.0");
        request.addHeader("Accept-Language", "ko-KR,ko;q=0.9");
        String cookieHeader = Json.str(w, "cookie", "");
        boolean newSession = false;
        String sid = sessionId;
        if (sid.length() == 0 && cookieHeader.indexOf("JSESSIONID=") >= 0) {
            int i = cookieHeader.indexOf("JSESSIONID=") + 11;
            int e = cookieHeader.indexOf(';', i);
            sid = e < 0 ? cookieHeader.substring(i) : cookieHeader.substring(i, e);
        }
        if (sid.length() == 0) {
            sid = "SESSION" + Long.toHexString(System.nanoTime()).toUpperCase();
            newSession = true;
        }
        WebSession session = new WebSession(sid, newSession || !sessions.containsKey(sid));
        Map<String, Object> attrs = new LinkedHashMap<String, Object>();
        String stored = sessions.get(sid);
        if (stored != null) {
            Map<String, Object> sm = Json.parseObject(stored);
            for (Map.Entry<String, Object> e : sm.entrySet()) {
                Object value = SessionStore.decode(e.getValue());
                session.setAttribute(e.getKey(), value);
                attrs.put(e.getKey(), value);
            }
        }
        session.markUsed();
        request.setSession(session);
        if (cookieHeader.length() > 0) {
            for (String part : cookieHeader.split(";")) {
                int eq = part.indexOf('=');
                if (eq > 0) {
                    request.addCookie(new Cookie(part.substring(0, eq).trim(), part.substring(eq + 1).trim()));
                }
            }
        }

        WebResponse response = new WebResponse();
        String contextPath = Json.str(w, "contextPath", "/app");
        URLClassLoader webLoader = loader();
        Map<String, Object> resources = w.get("resources") instanceof Map ? (Map<String, Object>) w.get("resources") : java.util.Collections.<String, Object>emptyMap();
        Map<String, Object> jsp = w.get("jsp") instanceof Map ? (Map<String, Object>) w.get("jsp") : java.util.Collections.<String, Object>emptyMap();
        WorkspaceFiles workspace = new WorkspaceFiles(resources, jsp, webLoader);
        WebContext ctx = new WebContext(contextPath, workspace);
        request.mount(ctx, workspace);
        workspace.begin(WorkspaceFiles.resolve("", Json.str(w, "target", "")));
        ByteArrayOutputStream logs = new ByteArrayOutputStream();
        PrintStream oldOut = System.out;
        long t0 = System.currentTimeMillis();
        installExitGuard();
        try {
            System.setOut(new PrintStream(logs, true));
            Class<?> c = webLoader.loadClass(className);
            Object instance = c.getConstructor().newInstance();
            if (instance instanceof JspServlet) {
                ((JspServlet) instance).service(request, response);
            } else if (instance instanceof javax.servlet.Servlet) {
                javax.servlet.Servlet servlet = (javax.servlet.Servlet) instance;
                servlet.init(new WebContext.Config(c.getSimpleName(), ctx));
                servlet.service(request, response);
            } else {
                throw new IllegalStateException(className + " is not a servlet");
            }
        } catch (Throwable t) {
            Throwable root = t;
            if (t instanceof InvocationTargetException) {
                root = ((InvocationTargetException) t).getTargetException();
            }
            response.setStatus(500);
            String trace = userStack(root);
            resp.put("error", trace);
            response.setContentType("text/html;charset=UTF-8");
            response.getJspWriter().write(tomcatErrorPage(className, trace));
        } finally {
            System.out.flush();
            System.setOut(oldOut);
            try { webLoader.close(); } catch (IOException ignored) {}
        }
        saveDb(db);
        Map<String, Object> after = new LinkedHashMap<String, Object>();
        for (Map.Entry<String, Object> e : session.attributes().entrySet()) {
            after.put(e.getKey(), String.valueOf(e.getValue()));
        }
        if (!session.isInvalid()) {
            sessions.put(sid, SessionStore.encode(session.attributes()));
        } else {
            sessions.remove(sid);
        }
        SessionStore.save(sessions);

        resp.put("ok", Boolean.valueOf(!resp.containsKey("error")));
        resp.put("status", Integer.valueOf(response.getStatus()));
        resp.put("body", response.getBody());
        resp.put("contentType", response.getContentType());
        Map<String, Object> headers = new LinkedHashMap<String, Object>();
        headers.putAll(response.getHeaders());
        resp.put("headers", headers);
        List<Object> cookies = new ArrayList<Object>();
        for (Cookie ck : response.getCookies()) {
            cookies.add(ck.toHeader());
        }
        resp.put("setCookie", cookies);
        if (newSession) {
            Cookie sessionCookie = new Cookie("JSESSIONID", sid);
            sessionCookie.setPath("/app");
            sessionCookie.setHttpOnly(true);
            response.addCookie(sessionCookie);
        }
        resp.put("sessionId", sid);
        resp.put("sessionAttributes", after);
        resp.put("newSession", Boolean.valueOf(newSession));
        resp.put("serverLog", logs.toString());
        resp.put("elapsedMs", Long.valueOf(System.currentTimeMillis() - t0));
        return resp;
    }

    static String tomcatErrorPage(String className, String trace) {
        StringBuilder b = new StringBuilder();
        b.append("<!DOCTYPE html><html><head><meta charset=\"utf-8\"><title>HTTP Status 500 - Internal Server Error</title>");
        b.append("<style>body{font-family:'Segoe UI',sans-serif;margin:0;padding:0;}h1{background:#525D76;color:#fff;font-size:22px;padding:12px;margin:0;}");
        b.append(".box{padding:16px;font-size:13px;}pre{background:#f6f6f6;border:1px solid #ddd;padding:10px;overflow:auto;}</style></head><body>");
        b.append("<h1>HTTP Status 500 - Internal Server Error</h1><div class=\"box\">");
        b.append("<p><b>Type</b> Exception Report</p><p><b>Message</b> The servlet ").append(className).append(" failed.</p>");
        b.append("<p><b>Description</b> The server encountered an unexpected condition that prevented it from fulfilling the request.</p>");
        b.append("<p><b>Exception</b></p><pre>").append(escape(trace)).append("</pre>");
        b.append("<p><b>Apache Tomcat/8.5.100 (PlayTheClipse browser runtime)</b></p></div></body></html>");
        return b.toString();
    }

    static String escape(String s) {
        return s.replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;");
    }

    /** Session attributes kept between requests, mirroring a Tomcat in memory session. */
    static final class SessionStore {
        /** Java values keep their type across requests, like a real Tomcat session. */
        static String encode(Map<String, Object> attrs) {
            Map<String, Object> out = new LinkedHashMap<String, Object>();
            for (Map.Entry<String, Object> e : attrs.entrySet()) {
                Object v = e.getValue();
                Map<String, Object> box = new LinkedHashMap<String, Object>();
                if (v instanceof Number) {
                    box.put("i", v.toString());
                } else if (v instanceof Boolean) {
                    box.put("b", v.toString());
                } else {
                    box.put("s", String.valueOf(v));
                }
                out.put(e.getKey(), box);
            }
            return Json.write(out);
        }

        @SuppressWarnings("unchecked")
        static Object decode(Object raw) {
            if (!(raw instanceof Map)) {
                return raw == null ? null : String.valueOf(raw);
            }
            Map<String, Object> box = (Map<String, Object>) raw;
            if (box.containsKey("i")) {
                try {
                    return Integer.valueOf(Db.text(box.get("i")));
                } catch (RuntimeException e) {
                    return Db.text(box.get("i"));
                }
            }
            if (box.containsKey("b")) {
                return Boolean.valueOf(String.valueOf(box.get("b")));
            }
            return box.get("s");
        }

        static Map<String, String> load() {
            Map<String, String> out = new LinkedHashMap<String, String>();
            try {
                String text = readText(new File(base(), "session.json").getPath());
                if (text.trim().length() == 0) {
                    return out;
                }
                Map<String, Object> root = Json.parseObject(text);
                Object list = root.get("sessions");
                if (list instanceof List) {
                    for (Object o : (List<Object>) list) {
                        Map<String, Object> m = (Map<String, Object>) o;
                        out.put(Json.str(m, "id", ""), Json.str(m, "attrs", "{}"));
                    }
                }
            } catch (RuntimeException e) {
                return out;
            } catch (IOException e) {
                return out;
            }
            return out;
        }

        static void save(Map<String, String> sessions) {
            List<Object> list = new ArrayList<Object>();
            for (Map.Entry<String, String> e : sessions.entrySet()) {
                Map<String, Object> m = new LinkedHashMap<String, Object>();
                m.put("id", e.getKey());
                m.put("attrs", e.getValue());
                list.add(m);
            }
            Map<String, Object> root = new LinkedHashMap<String, Object>();
            root.put("sessions", list);
            writeText(file("session.json"), Json.write(root));
        }
    }
}
