package ptc.web;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayDeque;
import java.util.Map;

import javax.servlet.ServletException;

/** A request-local, project-scoped snapshot provided by the browser workspace.
 *  This does not map paths to the operating system or to a remote server. */
public final class WorkspaceFiles {
    private final Map<String, Object> resources;
    private final Map<String, Object> dynamicPages;
    private final ClassLoader loader;
    private final ArrayDeque<String> stack = new ArrayDeque<String>();

    public WorkspaceFiles(Map<String, Object> resources, Map<String, Object> dynamicPages, ClassLoader loader) {
        this.resources = resources;
        this.dynamicPages = dynamicPages;
        this.loader = loader;
    }

    public static String resolve(String from, String target) {
        if (target == null || target.length() == 0 || target.startsWith("//")
                || target.matches(".*[\\p{Cntrl}\\\\:%?#].*")) return null;
        String path = target.startsWith("/") ? target.substring(1)
                : from.substring(0, from.lastIndexOf('/') + 1) + target;
        ArrayDeque<String> parts = new ArrayDeque<String>();
        for (String part : path.split("/")) {
            if (part.length() == 0 || ".".equals(part)) continue;
            if ("..".equals(part)) {
                if (parts.isEmpty()) return null;
                parts.removeLast();
            } else parts.add(part);
        }
        return parts.isEmpty() ? null : String.join("/", parts);
    }

    public InputStream open(String target) {
        String path = resolve("", target);
        Object value = path == null ? null : resources.get(path);
        if (value instanceof String) return new ByteArrayInputStream(((String) value).getBytes(StandardCharsets.UTF_8));
        Object encoded = value instanceof Map ? ((Map<?, ?>) value).get("base64") : null;
        if (encoded instanceof String) {
            try { return new ByteArrayInputStream(java.util.Base64.getDecoder().decode((String) encoded)); }
            catch (IllegalArgumentException ignored) { return null; }
        }
        return null;
    }

    public boolean isPage(String path) {
        return path != null && dynamicPages.get(path) instanceof String;
    }

    public void begin(String page) { if (page != null) stack.push(page); }

    public void dispatch(String path, WebRequest request, WebResponse response, boolean include)
            throws ServletException, IOException {
        if (!isPage(path)) throw new ServletException("Virtual JSP not found: " + path);
        if (stack.size() >= 24 || stack.contains(path)) throw new ServletException("Virtual JSP include cycle or depth limit: " + path);
        stack.push(path);
        if (include) response.beginInclude();
        try {
            Object page = loader.loadClass((String) dynamicPages.get(path)).getConstructor().newInstance();
            if (!(page instanceof JspServlet)) throw new ServletException("Not a virtual JSP: " + path);
            ((JspServlet) page).service(request, response);
        } catch (ReflectiveOperationException e) {
            throw new ServletException("Cannot load virtual JSP: " + path, e);
        } finally {
            if (include) response.endInclude();
            stack.pop();
        }
    }
}
