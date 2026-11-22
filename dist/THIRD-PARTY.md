# THIRD-PARTY

| Component | Version | License | Use in this project |
| --- | --- | --- | --- |
| Eclipse Platform icons | eclipse.platform.images master | EPL-2.0 | Toolbar, tree and view icons in `src/web/icons` |
| Eclipse Compiler for Java (ECJ) | 3.26.0 | EPL-2.0 | Java compilation inside the browser JVM (merged into `vendor/ptc-host.jar`) |
| CheerpJ | 4.3 | Commercial, free for personal and evaluation use | WebAssembly JVM (`vendor/cj4loader.js`, runtime downloaded from cjrtnc.leaningtech.com) |
| Playwright | 1.x | Apache-2.0 | Headless verification scripts only (not shipped) |

## Shipped binaries

- `vendor/ptc-host.jar`: PlayTheClipse host classes plus ECJ 3.26.0. Built from
  `src/java` by `tools/build-host.sh`.
- `vendor/cj4loader.js`: the CheerpJ 4.3 loader with its base path pinned to the
  official CDN (https://cjrtnc.leaningtech.com/4.3). No other CheerpJ file is
  redistributed; the runtime is fetched by the browser at run time.

## License texts

- EPL-2.0: https://www.eclipse.org/legal/epl-2.0/
- Apache-2.0: https://www.apache.org/licenses/LICENSE-2.0
