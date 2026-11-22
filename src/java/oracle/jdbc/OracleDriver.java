package oracle.jdbc;

import java.sql.Driver;
import java.sql.SQLException;

import ptc.jdbc.Jdbc;

/**
 * Class that Java textbooks load with Class.forName("oracle.jdbc.OracleDriver").
 * Registering it makes DriverManager return the browser database connection.
 */
public class OracleDriver implements Driver {
    static {
        Jdbc.register();
    }

    public java.sql.Connection connect(String url, java.util.Properties info) throws SQLException {
        return new Jdbc().connect(url, info);
    }

    public boolean acceptsURL(String url) {
        return new Jdbc().acceptsURL(url);
    }

    public java.sql.DriverPropertyInfo[] getPropertyInfo(String url, java.util.Properties info) {
        return new Jdbc().getPropertyInfo(url, info);
    }

    public int getMajorVersion() {
        return 11;
    }

    public int getMinorVersion() {
        return 2;
    }

    public boolean jdbcCompliant() {
        return false;
    }

    public java.util.logging.Logger getParentLogger() {
        return java.util.logging.Logger.getLogger("oracle.jdbc");
    }
}
