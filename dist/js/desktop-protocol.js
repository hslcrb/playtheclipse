const LAB = 'https://lab.playtheclipse.rhee.life';
const PAGES = 'https://playtheclipse.pages.dev';
const GITHUB = 'https://hslcrb.github.io';
const locals = new Set(['127.0.0.1', 'localhost']);
const MAX_JAR = 8 * 1024 * 1024;
const MAX_FILES = 128;
const MAX_RESOURCES = 2 * 1024 * 1024;

export const isWorkbenchOrigin = origin => {
  if ([LAB, PAGES, GITHUB].includes(origin)) return true;
  try {
    const url = new URL(origin);
    return url.protocol === 'http:' && locals.has(url.hostname);
  } catch { return false; }
};

export function desktopRuntimeUrl(location) {
  const url = new URL(location);
  if ([LAB, GITHUB].includes(url.origin)) return new URL('/desktop-runtime.html', PAGES);
  if (url.origin === PAGES) return new URL('/desktop-runtime.html', LAB);
  if (url.protocol === 'http:' && locals.has(url.hostname)) {
    return new URL('/desktop-runtime.html', `http://${url.hostname}:${url.port === '8124' ? '8123' : '8124'}`);
  }
  throw new Error('가상 데스크톱에 설정된 별도 실행 주소가 없습니다.');
}

export function projectMountPath(path) {
  if (typeof path !== 'string' || path.length > 240 || /[\\:%?#\x00-\x1f\x7f]/.test(path)) return null;
  const parts = path.split('/');
  if (parts.some(part => !part || part.startsWith('.'))) return null;
  return '/str/project/' + path;
}

const resourceSize = file => typeof file.data === 'string'
  ? new TextEncoder().encode(file.data).byteLength
  : file.data instanceof ArrayBuffer ? file.data.byteLength : Infinity;

export function isLaunchRequest(x) {
  if (!x || typeof x.mainClass !== 'string' || x.mainClass.length > 250 ||
      !/^(?:[$_\p{ID_Start}][$_\p{ID_Continue}]*\.)*[$_\p{ID_Start}][$_\p{ID_Continue}]*$/u.test(x.mainClass) ||
      !(x.jar instanceof ArrayBuffer) || x.jar.byteLength < 4 || x.jar.byteLength > MAX_JAR ||
      !Array.isArray(x.resources) || x.resources.length > MAX_FILES) return false;
  const magic = new Uint8Array(x.jar, 0, 4);
  if (magic[0] !== 80 || magic[1] !== 75 || magic[2] !== 3 || magic[3] !== 4) return false;
  const names = new Set();
  let total = 0;
  for (const file of x.resources) {
    const path = projectMountPath(file?.path);
    if (!path || names.has(path)) return false;
    names.add(path);
    total += resourceSize(file);
    if (total > MAX_RESOURCES) return false;
  }
  return true;
}

export function selectDesktopResources(files) {
  const resources = [];
  let total = 0;
  for (const file of files) {
    if (!projectMountPath(file.path) || /\.(?:java|class|jar|jsp|sql)$/i.test(file.path)) continue;
    if (resources.length === MAX_FILES) break;
    if (typeof file.text !== 'string' || file.text.length > MAX_RESOURCES) continue;
    let data = file.text;
    if (file.encoding === 'base64') {
      try { data = Uint8Array.from(atob(data), c => c.charCodeAt(0)).buffer; }
      catch { continue; }
    }
    const next = { path: file.path, data };
    const size = resourceSize(next);
    if (total + size > MAX_RESOURCES) continue;
    resources.push(next);
    total += size;
  }
  return resources;
}

export function usesJavaGui(source) {
  const code = source.replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g, ' ');
  return /\bjavax\s*\.\s*swing\b|\bjava\s*\.\s*awt\s*\.\s*(?:\*|Frame|Window|Dialog|Canvas|Panel|Button|TextField|Label|EventQueue)(?![\w$])/.test(code);
}

export const SWING_DEMO = `import javax.swing.*;
import java.awt.BorderLayout;
import java.awt.Dimension;

public class SwingDesktopDemo {
    public static void main(String[] args) {
        SwingUtilities.invokeLater(() -> {
            JFrame main = new JFrame("PlayTheClipse 가상 창");
            main.setDefaultCloseOperation(JFrame.DISPOSE_ON_CLOSE);
            JTextField name = new JTextField("호세", 14);
            JLabel status = new JLabel("이름을 입력한 뒤 버튼을 눌러 보세요.");
            JButton greet = new JButton("인사하기");
            greet.addActionListener(e -> status.setText("안녕하세요, " + name.getText() + "!"));
            JButton another = new JButton("두 번째 창");
            another.addActionListener(e -> {
                JDialog dialog = new JDialog(main, "두 번째 가상 창", false);
                dialog.add(new JLabel("이 창도 같은 Java 앱에서 열렸어요.", SwingConstants.CENTER));
                dialog.setSize(240, 105);
                dialog.setLocationRelativeTo(main);
                dialog.setVisible(true);
            });
            JPanel controls = new JPanel();
            controls.add(name);
            controls.add(greet);
            controls.add(another);
            main.add(controls, BorderLayout.NORTH);
            main.add(status, BorderLayout.SOUTH);
            main.setSize(new Dimension(350, 140));
            main.setLocation(8, 10);
            main.setVisible(true);
        });
    }
}
`;
