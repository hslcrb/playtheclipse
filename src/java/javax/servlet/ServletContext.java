package javax.servlet;

public interface ServletContext {
    String getContextPath();

    String getRealPath(String path);

    java.io.InputStream getResourceAsStream(String path);

    RequestDispatcher getRequestDispatcher(String path);

    Object getAttribute(String name);

    void setAttribute(String name, Object object);

    void log(String message);
}
