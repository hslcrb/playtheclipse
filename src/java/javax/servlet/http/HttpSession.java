package javax.servlet.http;

public interface HttpSession {
    String getId();

    Object getAttribute(String name);

    void setAttribute(String name, Object value);

    void removeAttribute(String name);

    void invalidate();

    long getCreationTime();

    long getLastAccessedTime();

    boolean isNew();

    int getMaxInactiveInterval();
}
