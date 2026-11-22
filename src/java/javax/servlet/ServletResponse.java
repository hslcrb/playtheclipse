package javax.servlet;

import java.io.IOException;
import java.io.PrintWriter;

public interface ServletResponse {
    void setContentType(String type);

    String getContentType();

    void setCharacterEncoding(String charset);

    String getCharacterEncoding();

    PrintWriter getWriter() throws IOException;

    void setBufferSize(int size);

    int getBufferSize();

    void flushBuffer() throws IOException;

    boolean isCommitted();

    void setStatus(int sc);

    int getStatus();

    void sendError(int sc) throws IOException;

    void sendError(int sc, String msg) throws IOException;

    void sendRedirect(String location) throws IOException;

    void setHeader(String name, String value);

    void addHeader(String name, String value);
}
