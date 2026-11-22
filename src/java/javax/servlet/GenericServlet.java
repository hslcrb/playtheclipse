package javax.servlet;

import java.io.IOException;

public abstract class GenericServlet implements Servlet {
    private ServletConfig config;

    public void init(ServletConfig config) throws ServletException {
        this.config = config;
        init();
    }

    public void init() throws ServletException {
        // template method
    }

    public ServletConfig getServletConfig() {
        return config;
    }

    public abstract void service(ServletRequest req, ServletResponse res) throws ServletException, IOException;

    public String getServletInfo() {
        return "";
    }

    public void destroy() {
        // no-op
    }

    public String getInitParameter(String name) {
        return config == null ? null : config.getInitParameter(name);
    }

    public ServletContext getServletContext() {
        return config == null ? null : config.getServletContext();
    }

    public void log(String msg) {
        System.out.println("[Servlet] " + msg);
    }
}
