package javax.servlet.http;

import java.io.IOException;

import javax.servlet.ServletResponse;

public interface HttpServletResponse extends ServletResponse {
    int SC_OK = 200;
    int SC_FOUND = 302;
    int SC_NOT_FOUND = 404;
    int SC_INTERNAL_SERVER_ERROR = 500;

    void addCookie(Cookie cookie);

    boolean containsHeader(String name);

    String encodeURL(String url);

    String getHeader(String name);

    java.util.Collection<String> getHeaderNames();
}
