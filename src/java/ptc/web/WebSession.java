package ptc.web;

import java.util.LinkedHashMap;
import java.util.Map;

import javax.servlet.http.HttpSession;

public class WebSession implements HttpSession {
    private final String id;
    private final Map<String, Object> attrs = new LinkedHashMap<String, Object>();
    private final long created;
    private long lastAccess;
    private boolean isNew;
    private boolean invalid;

    public WebSession(String id, boolean isNew) {
        this.id = id;
        this.created = System.currentTimeMillis();
        this.lastAccess = created;
        this.isNew = isNew;
    }

    public String getId() {
        return id;
    }

    public Object getAttribute(String name) {
        return attrs.get(name);
    }

    public void setAttribute(String name, Object value) {
        if (value == null) {
            attrs.remove(name);
        } else {
            attrs.put(name, value);
        }
    }

    public void removeAttribute(String name) {
        attrs.remove(name);
    }

    public void invalidate() {
        attrs.clear();
        invalid = true;
    }

    public boolean isInvalid() {
        return invalid;
    }

    public long getCreationTime() {
        return created;
    }

    public long getLastAccessedTime() {
        return lastAccess;
    }

    public boolean isNew() {
        return isNew;
    }

    public void markUsed() {
        lastAccess = System.currentTimeMillis();
        isNew = false;
    }

    public int getMaxInactiveInterval() {
        return 1800;
    }

    public Map<String, Object> attributes() {
        return attrs;
    }
}
