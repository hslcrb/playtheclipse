package javax.servlet;

import java.io.IOException;

/** Minimal Servlet API surface for the in browser Tomcat emulation. */
public interface Servlet {
    void init(ServletConfig config) throws ServletException;

    ServletConfig getServletConfig();

    void service(ServletRequest req, ServletResponse res) throws ServletException, IOException;

    String getServletInfo();

    void destroy();
}
