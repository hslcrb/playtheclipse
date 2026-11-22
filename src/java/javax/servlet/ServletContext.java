package javax.servlet;

public interface ServletContext {
    String getContextPath();

    String getRealPath(String path);

    Object getAttribute(String name);

    void setAttribute(String name, Object object);

    void log(String message);
}
