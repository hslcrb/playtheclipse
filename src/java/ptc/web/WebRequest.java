package ptc.web;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import javax.servlet.http.Cookie;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpSession;

/** In browser servlet request. The virtual HTTP layer fills it from the IDE. */
public class WebRequest implements HttpServletRequest {
    private String method = "GET";
    private String uri = "/";
    private String contextPath = "/app";
    private String queryString = "";
    private final Map<String, List<String>> params = new LinkedHashMap<String, List<String>>();
    private final Map<String, List<String>> headers = new LinkedHashMap<String, List<String>>();
    private final Map<String, Object> attributes = new HashMap<String, Object>();
    private List<Cookie> cookies = new ArrayList<Cookie>();
    private WebSession session;
    private String characterEncoding = "UTF-8";
    private String remoteAddr = "0:0:0:0:0:0:0:1";
    private WorkspaceFiles workspace;
    private WebContext servletContext = new WebContext("/app");

    public void setMethod(String m) {
        this.method = m == null ? "GET" : m.toUpperCase();
    }

    public void setRequestURI(String u) {
        this.uri = u;
    }

    public void setContextPath(String p) {
        this.contextPath = p;
    }

    public void setQueryString(String q) {
        this.queryString = q;
    }

    public void addParameter(String name, String value) {
        List<String> list = params.get(name);
        if (list == null) {
            list = new ArrayList<String>();
            params.put(name, list);
        }
        list.add(value);
    }

    public void parseQuery(String query) {
        if (query == null || query.length() == 0) {
            return;
        }
        String q = query.startsWith("?") ? query.substring(1) : query;
        for (String pair : q.split("&")) {
            if (pair.length() == 0) {
                continue;
            }
            int eq = pair.indexOf('=');
            String k = eq < 0 ? pair : pair.substring(0, eq);
            String v = eq < 0 ? "" : pair.substring(eq + 1);
            addParameter(urlDecode(k), urlDecode(v));
        }
    }

    public static String urlDecode(String s) {
        try {
            return java.net.URLDecoder.decode(s, "UTF-8");
        } catch (java.io.UnsupportedEncodingException e) {
            return s;
        }
    }

    public void addHeader(String name, String value) {
        List<String> list = headers.get(name);
        if (list == null) {
            list = new ArrayList<String>();
            headers.put(name, list);
        }
        list.add(value);
    }

    public void addCookie(Cookie c) {
        cookies.add(c);
    }

    public void setSession(WebSession s) {
        this.session = s;
    }

    public WebContext getServletContext() {
        return servletContext;
    }

    public void mount(WebContext context, WorkspaceFiles files) {
        servletContext = context;
        workspace = files;
        contextPath = context.getContextPath();
    }

    public javax.servlet.RequestDispatcher getRequestDispatcher(String path) {
        return servletContext.dispatcher(WorkspaceFiles.resolve(getServletPath(), path));
    }

    public void includeJsp(String caller, String target, javax.servlet.http.HttpServletResponse response)
            throws javax.servlet.ServletException, java.io.IOException {
        String resolved = WorkspaceFiles.resolve(caller, target);
        if (workspace == null || !workspace.isPage(resolved)) {
            throw new javax.servlet.ServletException("Virtual JSP not found: " + target);
        }
        workspace.dispatch(resolved, this, (WebResponse) response, true);
    }

    public String getMethod() {
        return method;
    }

    public String getRequestURI() {
        return uri;
    }

    public String getRequestURL() {
        return "http://localhost:8080" + uri;
    }

    public String getContextPath() {
        return contextPath;
    }

    public String getServletPath() {
        return uri.substring(Math.min(uri.length(), contextPath.length()));
    }

    public String getPathInfo() {
        return null;
    }

    public String getQueryString() {
        return queryString;
    }

    public String getHeader(String name) {
        List<String> list = headers.get(name);
        return list == null || list.isEmpty() ? null : list.get(0);
    }

    public java.util.Enumeration<String> getHeaderNames() {
        return Collections.enumeration(headers.keySet());
    }

    public HttpSession getSession() {
        return session;
    }

    public HttpSession getSession(boolean create) {
        return session;
    }

    public Cookie[] getCookies() {
        return cookies.isEmpty() ? null : cookies.toArray(new Cookie[0]);
    }

    public String getProtocol() {
        return "HTTP/1.1";
    }

    public String getServerName() {
        return "localhost";
    }

    public int getServerPort() {
        return 8080;
    }

    public Object getAttribute(String name) {
        return attributes.get(name);
    }

    public void setAttribute(String name, Object o) {
        attributes.put(name, o);
    }

    public void removeAttribute(String name) {
        attributes.remove(name);
    }

    public String getParameter(String name) {
        List<String> list = params.get(name);
        return list == null || list.isEmpty() ? null : list.get(0);
    }

    public String[] getParameterValues(String name) {
        List<String> list = params.get(name);
        return list == null ? null : list.toArray(new String[0]);
    }

    public Map<String, String[]> getParameterMap() {
        Map<String, String[]> m = new LinkedHashMap<String, String[]>();
        for (Map.Entry<String, List<String>> e : params.entrySet()) {
            m.put(e.getKey(), e.getValue().toArray(new String[0]));
        }
        return Collections.unmodifiableMap(m);
    }

    public String getCharacterEncoding() {
        return characterEncoding;
    }

    public void setCharacterEncoding(String env) {
        this.characterEncoding = env;
    }

    public String getRemoteAddr() {
        return remoteAddr;
    }

    public String getRemoteHost() {
        return remoteAddr;
    }

    public int getContentLength() {
        String cl = getHeader("Content-Length");
        if (cl == null) {
            return -1;
        }
        try {
            return Integer.parseInt(cl);
        } catch (NumberFormatException e) {
            return -1;
        }
    }
}
