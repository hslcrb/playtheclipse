package javax.servlet;

public interface ServletRequest {
    Object getAttribute(String name);

    void setAttribute(String name, Object o);

    void removeAttribute(String name);

    String getParameter(String name);

    String[] getParameterValues(String name);

    java.util.Map<String, String[]> getParameterMap();

    String getCharacterEncoding();

    void setCharacterEncoding(String env) throws java.io.UnsupportedEncodingException;

    String getRemoteAddr();

    String getRemoteHost();

    int getContentLength();

    ServletContext getServletContext();

    RequestDispatcher getRequestDispatcher(String path);
}
