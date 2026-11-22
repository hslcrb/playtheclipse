package javax.servlet.jsp;

import java.io.IOException;
import java.io.Writer;

/** The JSP implicit out object. Buffers the page the way Jasper does. */
public class JspWriter extends Writer {
    private final StringBuilder buffer = new StringBuilder();

    public void write(char[] cbuf, int off, int len) {
        buffer.append(cbuf, off, len);
    }

    public void write(String s) {
        buffer.append(s);
    }

    public void write(int c) {
        buffer.append((char) c);
    }

    public void print(String s) {
        buffer.append(s == null ? "null" : s);
    }

    public void print(Object o) {
        buffer.append(String.valueOf(o));
    }

    public void print(int i) {
        buffer.append(i);
    }

    public void print(long l) {
        buffer.append(l);
    }

    public void print(double d) {
        buffer.append(d);
    }

    public void print(char c) {
        buffer.append(c);
    }

    public void print(boolean b) {
        buffer.append(b);
    }

    public void println(String s) {
        buffer.append(s == null ? "null" : s).append('\n');
    }

    public void println(Object o) {
        buffer.append(String.valueOf(o)).append('\n');
    }

    public void println() {
        buffer.append('\n');
    }

    public void newLine() {
        buffer.append('\n');
    }

    public void clear() {
        buffer.setLength(0);
    }

    public void flush() throws IOException {
        // nothing to flush, the page is collected after service()
    }

    public void close() throws IOException {
        flush();
    }

    public String getContent() {
        return buffer.toString();
    }

    public int getBufferSize() {
        return buffer.length();
    }
}
