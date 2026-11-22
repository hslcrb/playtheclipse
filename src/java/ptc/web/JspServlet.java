package ptc.web;

import java.io.IOException;

import javax.servlet.ServletException;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;

/**
 * Base class of the servlets that the JSP translator generates. Jasper compiles
 * each JSP page into a servlet with a _jspService method, and this runtime does
 * the same in the browser.
 */
public abstract class JspServlet {
    protected abstract void _jspService(HttpServletRequest request, HttpServletResponse response)
            throws ServletException, IOException;

    public void service(HttpServletRequest request, HttpServletResponse response) throws ServletException, IOException {
        _jspService(request, response);
    }
}
