package javax.servlet.http;

public class Cookie {
    private final String name;
    private String value;
    private String path = "/";
    private int maxAge = -1;
    private boolean httpOnly;

    public Cookie(String name, String value) {
        this.name = name;
        this.value = value;
    }

    public String getName() {
        return name;
    }

    public String getValue() {
        return value;
    }

    public void setValue(String value) {
        this.value = value;
    }

    public String getPath() {
        return path;
    }

    public void setPath(String path) {
        this.path = path;
    }

    public int getMaxAge() {
        return maxAge;
    }

    public void setMaxAge(int maxAge) {
        this.maxAge = maxAge;
    }

    public boolean isHttpOnly() {
        return httpOnly;
    }

    public void setHttpOnly(boolean httpOnly) {
        this.httpOnly = httpOnly;
    }

    public String toHeader() {
        StringBuilder b = new StringBuilder();
        b.append(name).append('=').append(value);
        if (path != null) {
            b.append("; Path=").append(path);
        }
        if (maxAge >= 0) {
            b.append("; Max-Age=").append(maxAge);
        }
        if (httpOnly) {
            b.append("; HttpOnly");
        }
        return b.toString();
    }
}
