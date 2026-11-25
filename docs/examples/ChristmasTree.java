import java.awt.*;
import java.awt.event.*;
import java.awt.geom.*;
import java.awt.image.BufferedImage;
import java.io.File;
import java.util.Random;
import javax.imageio.ImageIO;
import javax.swing.*;

public final class ChristmasTree {
    private static final int W = 800, H = 520;
    private static final Color IVORY = new Color(255, 235, 182);
    private static final Color[] GLASS = {
        new Color(232, 111, 79), new Color(249, 207, 123),
        new Color(128, 205, 192), new Color(197, 140, 171)
    };
    private static final double[][] BULBS = new double[76][4];
    private static final BufferedImage[] HALOS = new BufferedImage[GLASS.length];
    private static final double[][] SNOW = new double[116][5];

    static {
        for (int i = 0; i < HALOS.length; i++) {
            HALOS[i] = new BufferedImage(28, 28, BufferedImage.TYPE_INT_ARGB);
            Graphics2D g = HALOS[i].createGraphics();
            hints(g);
            glow(g, 14, 14, 13, GLASS[i], 105);
            g.dispose();
        }
        Random r = new Random(251225);
        for (int i = 0; i < BULBS.length; i++) {
            double y = 132 + r.nextDouble() * 281;
            double half = 21 + (y - 132) * .50;
            BULBS[i] = new double[]{510 + (r.nextDouble() * 2 - 1) * half, y,
                1.3 + r.nextDouble() * 1.7, r.nextDouble() * Math.PI * 2};
        }
        for (int i = 0; i < SNOW.length; i++) {
            SNOW[i] = new double[]{r.nextInt(W), r.nextInt(H), 6 + r.nextDouble() * 27,
                .55 + r.nextDouble() * 1.4, r.nextDouble() * 6};
        }
    }

    private static void hints(Graphics2D g) {
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING, RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING, RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
    }

    private static void glow(Graphics2D g, double x, double y, double radius, Color color, int alpha) {
        for (int k = 9; k >= 1; k--) {
            double r = radius * k / 9;
            g.setColor(new Color(color.getRed(), color.getGreen(), color.getBlue(), alpha * (11 - k) / 55));
            g.fill(new Ellipse2D.Double(x - r, y - r, r * 2, r * 2));
        }
    }

    private static Path2D fir(double x, double y, double height, double width, int jag) {
        Path2D path = new Path2D.Double();
        path.moveTo(x, y);
        for (int side : new int[]{1, -1}) {
            for (int n = 0; n < 4; n++) {
                int k = side == 1 ? n : 3 - n;
                double yy = y + height * (.30 + .22 * k);
                double xx = width * (.36 + .21 * k);
                if (side == 1) {
                    path.quadTo(x + xx * .52, yy - height * .09, x + xx, yy);
                    path.quadTo(x + xx * .72, yy + jag, x + xx * .58, yy + jag * .48);
                } else {
                    path.quadTo(x - xx * .75, yy + jag, x - xx, yy);
                    path.quadTo(x - xx * .55, yy - height * .10, x - xx * .40, yy - height * .16);
                }
            }
        }
        path.closePath();
        return path;
    }

    private static BufferedImage backdrop() {
        BufferedImage bg = new BufferedImage(W, H, BufferedImage.TYPE_INT_RGB);
        Graphics2D g = bg.createGraphics();
        hints(g);
        g.setPaint(new GradientPaint(0, 0, new Color(9, 22, 39), 0, H, new Color(33, 63, 73)));
        g.fillRect(0, 0, W, H);
        glow(g, 580, 244, 276, new Color(67, 130, 113), 44);
        glow(g, 665, 80, 72, new Color(184, 213, 196), 47);
        g.setColor(new Color(219, 224, 198, 192));
        g.fill(new Ellipse2D.Double(650, 65, 28, 28));
        g.setColor(new Color(21, 45, 58));
        g.fill(new Ellipse2D.Double(657, 60, 26, 26));

        Random landscape = new Random(129);
        for (int i = 0; i < 48; i++) {
            int x = i * 18 - 19, y = 252 + landscape.nextInt(94);
            double h = 60 + landscape.nextInt(133);
            g.setColor(i % 2 == 0 ? new Color(19, 45, 53) : new Color(23, 53, 61));
            g.fill(fir(x, y, h, h * .30, 2));
        }
        Path2D snowbank = new Path2D.Double();
        snowbank.moveTo(0, 426);
        snowbank.curveTo(205, 392, 220, 450, 409, 421);
        snowbank.curveTo(620, 388, 678, 432, W, 408);
        snowbank.lineTo(W, H); snowbank.lineTo(0, H); snowbank.closePath();
        g.setPaint(new GradientPaint(0, 413, new Color(75, 112, 119), 0, H, new Color(18, 42, 57)));
        g.fill(snowbank);
        g.setColor(new Color(14, 36, 48, 130));
        g.fill(new Ellipse2D.Double(333, 414, 361, 45));
        glow(g, 514, 427, 150, new Color(227, 178, 105), 45);
        g.setColor(new Color(94, 58, 44));
        g.fillRoundRect(501, 385, 21, 49, 5, 5);

        Path2D tree = fir(510, 103, 318, 172, 12);
        g.setPaint(new GradientPaint(347, 408, new Color(6, 48, 48), 594, 116, new Color(41, 114, 85)));
        g.fill(tree);
        g.setClip(tree);
        for (int j = 0; j < 255; j++) {
            int x = 332 + landscape.nextInt(356), y = 109 + landscape.nextInt(318);
            g.setColor(j % 5 == 0 ? new Color(173, 211, 191, 66) : new Color(104, 159, 128, 65));
            g.drawLine(x, y, x + (x < 510 ? -1 : 1) * (5 + landscape.nextInt(18)), y + 3);
        }
        g.setStroke(new BasicStroke(1.05f));
        g.setColor(new Color(249, 192, 112, 164));
        for (int i = 0; i < 6; i++) {
            double y = 157 + i * 44, k = 46 + i * 21;
            Path2D ribbon = new Path2D.Double();
            ribbon.moveTo(510 - k, y + 10);
            ribbon.curveTo(482, y + 67, 546, y + 43, 510 + k, y - 8);
            g.draw(ribbon);
        }
        g.setClip(null);
        gift(g, 426, 424, 37, 23, new Color(124, 58, 58));
        gift(g, 460, 431, 26, 19, new Color(43, 101, 96));
        gift(g, 557, 427, 40, 23, new Color(121, 87, 64));

        g.setColor(new Color(216, 175, 111));
        g.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, 11));
        g.drawString("W I N T E R   P O S T C A R D", 61, 198);
        g.drawLine(61, 215, 99, 215);
        g.setColor(new Color(250, 237, 211));
        g.setFont(new Font(Font.SERIF, Font.ITALIC, 61));
        g.drawString("Silent", 58, 281);
        g.drawString("Night", 83, 344);
        g.setColor(new Color(198, 214, 208));
        g.setFont(new Font(Font.SANS_SERIF, Font.PLAIN, 12));
        g.drawString("a little light in the long winter", 62, 379);
        g.setColor(new Color(218, 222, 191, 115));
        g.drawRoundRect(19, 19, W - 39, H - 39, 6, 6);
        g.dispose();
        return bg;
    }

    private static void gift(Graphics2D g, int x, int y, int w, int h, Color c) {
        g.setColor(c);
        g.fillRoundRect(x, y, w, h, 3, 3);
        g.setColor(new Color(236, 192, 124, 173));
        g.fillRect(x + w / 2 - 1, y, 3, h);
        g.fillRect(x, y + h / 3, w, 2);
    }

    private static void animate(Graphics2D g, double t, boolean lights) {
        hints(g);
        if (lights) {
            for (int i = 0; i < BULBS.length; i++) {
                double[] b = BULBS[i];
                double twinkle = .75 + .25 * Math.sin(t * 1.6 + b[3]);
                Color c = GLASS[i % GLASS.length];
                Composite original = g.getComposite();
                g.setComposite(AlphaComposite.SrcOver.derive((float)twinkle));
                int radius = 5 + (int)(b[2] * 2.4);
                g.drawImage(HALOS[i % HALOS.length], (int)b[0] - radius, (int)b[1] - radius, radius * 2, radius * 2, null);
                g.setComposite(original);
                g.setColor(new Color(c.getRed(), c.getGreen(), c.getBlue(), (int)(235 * twinkle)));
                g.fill(new Ellipse2D.Double(b[0] - b[2], b[1] - b[2], b[2] * 2, b[2] * 2));
            }
            glow(g, 511, 99, 44, IVORY, 110);
        }
        Path2D star = new Path2D.Double();
        for (int i = 0; i < 10; i++) {
            double angle = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 == 0 ? 17 : 6.3;
            double x = 511 + Math.cos(angle) * r, y = 99 + Math.sin(angle) * r;
            if (i == 0) star.moveTo(x, y); else star.lineTo(x, y);
        }
        star.closePath();
        g.setColor(lights ? IVORY : new Color(144, 131, 97));
        g.fill(star);
        for (double[] s : SNOW) {
            double x = s[0] + Math.sin(t * .65 + s[4]) * 13;
            double y = (s[1] + t * s[2]) % H;
            double r = s[3];
            g.setColor(new Color(230, 240, 231, 45 + (int)(r * 55)));
            g.fill(new Ellipse2D.Double(x, y, r * 2, r * 2));
        }
    }

    private static final class Scene extends JPanel {
        private static final long serialVersionUID = 1L;
        final BufferedImage base = backdrop();
        long elapsed;
        boolean lights = true;
        final Timer clock = new Timer(40, e -> { elapsed += 40; repaint(); });

        Scene() {setPreferredSize(new Dimension(800, 520));setBackground(new Color(9, 22, 39));}
        @Override protected void paintComponent(Graphics original) {
            super.paintComponent(original);
            Graphics2D g = (Graphics2D)original.create();
            double scale = Math.min(getWidth() / (double)W, getHeight() / (double)H);
            g.translate((getWidth() - W * scale) / 2.0, (getHeight() - H * scale) / 2.0);
            g.scale(scale, scale);
            g.drawImage(base, 0, 0, null);
            animate(g, elapsed / 1000.0, lights);
            g.dispose();
        }
    }

    public static void main(String[] args) throws Exception {
        if (args.length == 2 && "--preview".equals(args[0])) {
            BufferedImage img = backdrop();
            Graphics2D g = img.createGraphics();
            animate(g, 4.2, true);
            g.dispose();
            ImageIO.write(img, "PNG", new File(args[1]));
            return;
        }
        SwingUtilities.invokeLater(() -> {
            JFrame frame = new JFrame("Silent Night · 겨울 엽서");
            Scene scene = new Scene();
            frame.setDefaultCloseOperation(WindowConstants.DISPOSE_ON_CLOSE);
            JPanel controls = new JPanel(new FlowLayout(FlowLayout.CENTER));
            controls.setBackground(new Color(12, 31, 48));
            JButton bulbs = new JButton("Lights off"), pause = new JButton("Pause snow");
            bulbs.addActionListener(e -> { scene.lights = !scene.lights; bulbs.setText(scene.lights ? "Lights off" : "Lights on"); scene.repaint(); });
            pause.addActionListener(e -> { if (scene.clock.isRunning()) {scene.clock.stop(); pause.setText("Resume snow");}
                else {scene.clock.start(); pause.setText("Pause snow");} });
            controls.add(bulbs); controls.add(pause);
            frame.add(scene, BorderLayout.CENTER); frame.add(controls, BorderLayout.SOUTH);
            frame.addWindowListener(new WindowAdapter() {
                @Override public void windowClosed(WindowEvent e) { scene.clock.stop(); }
            });
            frame.pack();
            Rectangle bounds = GraphicsEnvironment.getLocalGraphicsEnvironment().getMaximumWindowBounds();
            frame.setSize(Math.min(frame.getWidth(), Math.max(260, bounds.width - 16)),
                Math.min(frame.getHeight(), Math.max(245, bounds.height - 24)));
            frame.setLocation(4, 4);
            frame.setVisible(true);
            scene.clock.start();
        });
    }
}
