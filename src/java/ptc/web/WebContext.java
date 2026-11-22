package ptc.web;

import javax.servlet.ServletConfig;
import javax.servlet.ServletContext;

public class WebContext implements ServletContext {
    private final String contextPath;
    private final java.util.Map<String, Object> attributes = new java.util.HashMap<String, Object>();

    public WebContext(String contextPath) {
        this.contextPath = contextPath;
    }

    public String getContextPath() {
        return contextPath;
    }

    public String getRealPath(String path) {
        return "/files/ptc/webapp" + path;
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
