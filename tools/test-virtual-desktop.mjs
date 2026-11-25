import assert from 'node:assert/strict';
import test from 'node:test';
import * as desktop from '../src/web/js/desktop-protocol.js';

test('Java GUI runs in a distinct known origin, not the workbench origin', () => {
  assert.equal(typeof desktop.desktopRuntimeUrl, 'function');
  assert.equal(desktop.desktopRuntimeUrl('https://lab.playtheclipse.rhee.life/').origin, 'https://playtheclipse.pages.dev');
  assert.equal(desktop.desktopRuntimeUrl('https://playtheclipse.pages.dev/').origin, 'https://lab.playtheclipse.rhee.life');
  assert.equal(desktop.desktopRuntimeUrl('https://hslcrb.github.io/playtheclipse/').origin, 'https://playtheclipse.pages.dev');
  assert.equal(desktop.desktopRuntimeUrl('http://127.0.0.1:8123/').origin, 'http://127.0.0.1:8124');
  assert.throws(() => desktop.desktopRuntimeUrl('https://unknown.test/'));
});

test('only safe project paths and bounded JARs can mount in the display session', () => {
  assert.equal(desktop.projectMountPath('assets/안내.txt'), '/str/project/assets/안내.txt');
  for (const bad of ['../file', '/absolute', 'x/../file', 'x//file', 'x\\y', '%2e%2e/x', 'stream:stdin']) {
    assert.equal(desktop.projectMountPath(bad), null);
  }
  assert.equal(desktop.isLaunchRequest({ mainClass: 'example.Main', jar: new Uint8Array([80,75,3,4]).buffer, resources: [] }), true);
  assert.equal(desktop.isLaunchRequest({ mainClass: 'example/Main', jar: new Uint8Array([80,75,3,4]).buffer, resources: [] }), false);
  assert.equal(desktop.isLaunchRequest({ mainClass: 'Main', jar: new Uint8Array([80,75,3,4]).buffer, resources: [{path: '../a', data: 'x'}] }), false);
});

test('Swing and AWT source is detected without promoting comments or non-GUI imports', () => {
  assert.equal(desktop.usesJavaGui('import javax.swing.*; class App {}'), true);
  assert.equal(desktop.usesJavaGui('new java.awt.Frame()'), true);
  assert.equal(desktop.usesJavaGui('// import javax.swing.*;\nclass App {}'), false);
  assert.equal(desktop.usesJavaGui('import java.awt.Color; class Cli {}'), false);
});
