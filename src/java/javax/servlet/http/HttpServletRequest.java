package javax.servlet.http;

import javax.servlet.ServletRequest;

public interface HttpServletRequest extends ServletRequest {
    String getMethod();

    String getRequestURI();

    String getRequestURL();

    String getContextPath();

    String getServletPath();

    String getPathInfo();

    String getQueryString();

    String getHeader(String name);

    java.util.Enumeration<String> getHeaderNames();

    HttpSession getSession();

    HttpSession getSession(boolean create);

    Cookie[] getCookies();

    String getProtocol();

    String getServerName();

    int getServerPort();
}
