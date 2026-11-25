package ptc.web;

import java.io.IOException;
import java.io.PrintWriter;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

import javax.servlet.http.Cookie;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.jsp.JspWriter;

/** In browser servlet response, collected and handed back to the IDE preview. */
public class WebResponse implements HttpServletResponse {
    private int status = 200;
    private String contentType = "text/html;charset=UTF-8";
    private String characterEncoding = "UTF-8";
    private final StringBuilder headers = new StringBuilder();
    private final Map<String, String> headerMap = new LinkedHashMap<String, String>();
    private final List<Cookie> cookies = new ArrayList<Cookie>();
    private final PrintWriter writer;
    private final JspWriter jspWriter = new JspWriter();
    private String redirect;
    private boolean committed;
    private int includeDepth;

    public WebResponse() {
        writer = new PrintWriter(jspWriter);
    }

    public void setContentType(String type) {
        if (includeDepth > 0) return;
        this.contentType = type;
    }

    public String getContentType() {
        return contentType;
    }

    public void setCharacterEncoding(String charset) {
        if (includeDepth > 0) return;
        this.characterEncoding = charset;
    }

    public String getCharacterEncoding() {
        return characterEncoding;
    }

    public PrintWriter getWriter() throws IOException {
        return writer;
    }

    public JspWriter getJspWriter() {
        return jspWriter;
    }

    public void setBufferSize(int size) {
        // buffer is unbounded in the browser runtime
    }

    public int getBufferSize() {
        return jspWriter.getBufferSize();
    }

    public void flushBuffer() throws IOException {
        if (includeDepth > 0) return;
        committed = true;
        writer.flush();
    }

    public boolean isCommitted() {
        return committed;
    }

    public void setStatus(int sc) {
        if (includeDepth > 0) return;
        this.status = sc;
    }

    public int getStatus() {
        return status;
    }

    public void sendError(int sc) throws IOException {
        sendError(sc, null);
    }

    public void sendError(int sc, String msg) throws IOException {
        if (includeDepth > 0) return;
        this.status = sc;
        committed = true;
    }

    public void sendRedirect(String location) throws IOException {
        if (includeDepth > 0) return;
        this.status = 302;
        this.redirect = location;
        setHeader("Location", location);
        committed = true;
    }

    public void setHeader(String name, String value) {
        if (includeDepth > 0) return;
        headerMap.put(name, value);
    }

    public void addHeader(String name, String value) {
        if (includeDepth > 0) return;
        String old = headerMap.get(name);
        headerMap.put(name, old == null ? value : old + ", " + value);
    }

    public boolean containsHeader(String name) {
        return headerMap.containsKey(name);
    }

    public String getHeader(String name) {
        return headerMap.get(name);
    }

    public Collection<String> getHeaderNames() {
        return headerMap.keySet();
    }

    public void addCookie(Cookie cookie) {
        if (includeDepth > 0) return;
        cookies.add(cookie);
    }

    public String encodeURL(String url) {
        return url;
    }

    public List<Cookie> getCookies() {
        return cookies;
    }

    public String getRedirect() {
        return redirect;
    }

    /** Body text, either what the writer received or what the JSP writer buffered. */
    public String getBody() {
        writer.flush();
        return jspWriter.getContent();
    }

    void beginInclude() { includeDepth++; }
    void endInclude() { includeDepth--; }

    void clearForForward() {
        if (isCommitted() || includeDepth > 0) throw new IllegalStateException("Response already committed or inside an include");
        jspWriter.clear();
    }

    public Map<String, String> getHeaders() {
        return headerMap;
    }

    public String getHeadersText() {
        return headers.toString();
    }
}
