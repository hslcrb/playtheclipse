package ptc.web;

import javax.servlet.ServletConfig;
import javax.servlet.ServletContext;

public class WebContext implements ServletContext {
    private final String contextPath;
    private final WorkspaceFiles workspace;
    private final java.util.Map<String, Object> attributes = new java.util.HashMap<String, Object>();

    public WebContext(String contextPath) {
        this(contextPath, null);
    }

    public WebContext(String contextPath, WorkspaceFiles workspace) {
        this.contextPath = contextPath;
        this.workspace = workspace;
    }

    public String getContextPath() {
        return contextPath;
    }

    public String getRealPath(String path) {
        return null; // There is no real filesystem path in this virtual web application.
    }

    public java.io.InputStream getResourceAsStream(String path) {
        return workspace == null || path == null || !path.startsWith("/") ? null : workspace.open(path);
    }

    public javax.servlet.RequestDispatcher getRequestDispatcher(String path) {
        if (path == null || !path.startsWith("/")) return null;
        return dispatcher(WorkspaceFiles.resolve("", path));
    }

    javax.servlet.RequestDispatcher dispatcher(final String path) {
        if (workspace == null || !workspace.isPage(path)) return null;
        return new javax.servlet.RequestDispatcher() {
            public void include(javax.servlet.ServletRequest req, javax.servlet.ServletResponse res)
                    throws javax.servlet.ServletException, java.io.IOException {
                workspace.dispatch(path, (WebRequest) req, (WebResponse) res, true);
            }

            public void forward(javax.servlet.ServletRequest req, javax.servlet.ServletResponse res)
                    throws javax.servlet.ServletException, java.io.IOException {
                WebResponse response = (WebResponse) res;
                response.clearForForward();
                workspace.dispatch(path, (WebRequest) req, response, false);
            }
        };
    }

    public Object getAttribute(String name) {
        return attributes.get(name);
    }

    public void setAttribute(String name, Object object) {
        attributes.put(name, object);
    }

    public void log(String message) {
        System.out.println("[Application] " + message);
    }

    public static class Config implements ServletConfig {
        private final String name;
        private final ServletContext ctx;

        public Config(String name, ServletContext ctx) {
            this.name = name;
            this.ctx = ctx;
        }

        public String getServletName() {
            return name;
        }

        public ServletContext getServletContext() {
            return ctx;
        }

        public String getInitParameter(String p) {
            return null;
        }
    }
}
