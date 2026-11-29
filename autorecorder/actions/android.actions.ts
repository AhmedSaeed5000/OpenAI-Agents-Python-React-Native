/**
 * React Native takes: the app runs on the Android emulator and is driven over adb, while the browser page
 * the engine opened is the demo window (tools/device-mirror.mjs, the emulator screen). Every tap is
 * shown as the recorder's cursor gliding to the same spot on that window and clicking, then sent to the
 * device with `adb shell input tap`. Nothing is drawn over the app.
 *
 * - The page's screen is opened by deep link (copilotqa://page/<id>, the harness router in
 *   MyCopilotApp/App.tsx), after a force-stop, so every take starts from a fresh app.
 * - The prompt is pasted in one go (`pastePrompt`, one `adb shell input text`); ANDROID_TYPE=human types
 *   it character by character instead.
 * - What is on screen is read with `uiautomator dump` (text, content-desc, bounds of every node).
 * - The reply has arrived when new text appeared after the send and the screen's text stayed the same for
 *   three reads in a row. A red box (LogBox "Render Error" / an uncaught error) fails the take.
 */
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { type Page } from 'playwright';
import { type ActionContext, type PageActionHandler, type PageRecordConfig } from '../core/types';
import { humanClick, humanGlide } from '../core/overlays/cursor';
import { isFast } from '../core/fast';
import { checkpoint } from '../core/timeline';
import { sleep } from '../core/overlays/human';

const run = promisify(execFile);
export const APP_PACKAGE = process.env.APP_PACKAGE || 'com.mycopilotapp';
let SCREEN: { w: number; h: number } | null = null;
/** The device's screen size (adb shell wm size), read once. */
async function screenSize(): Promise<{ w: number; h: number }> {
  if (SCREEN) return SCREEN;
  const m = /(\d+)x(\d+)\s*$/.exec((await adb(['shell', 'wm', 'size']).catch(() => '')).trim());
  SCREEN = m ? { w: +m[1], h: +m[2] } : { w: 1080, h: 2400 };
  return SCREEN;
}

function adbPath(): string {
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
  const exe = process.platform === 'win32' ? 'adb.exe' : 'adb';
  if (sdk && existsSync(join(sdk, 'platform-tools', exe))) return join(sdk, 'platform-tools', exe);
  return 'adb';
}
const ADB = adbPath();

export async function adb(args: string[], timeoutMs = 30_000): Promise<string> {
  const serial = process.env.ANDROID_SERIAL ? ['-s', process.env.ANDROID_SERIAL] : [];
  const { stdout } = await run(ADB, [...serial, ...args], { timeout: timeoutMs, maxBuffer: 32 * 1024 * 1024 });
  return stdout;
}

export interface UiNode {
  text: string;
  desc: string;
  rid: string;
  cls: string;
  clickable: boolean;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const attr = (s: string, name: string): string => {
  const m = new RegExp(`\\b${name}="([^"]*)"`).exec(s);
  return m ? m[1].replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') : '';
};

/** Every node on screen. A screen that never idles (a spinner) can fail a dump: retried. */
export async function dumpUi(): Promise<UiNode[]> {
  for (let i = 0; i < 4; i++) {
    try {
      await adb(['shell', 'uiautomator', 'dump', '/sdcard/qa-ui.xml'], 20_000);
      const xml = await adb(['exec-out', 'cat', '/sdcard/qa-ui.xml']);
      const nodes: UiNode[] = [];
      for (const m of xml.matchAll(/<node\b[^>]*>/g)) {
        const b = /\[(\d+),(\d+)\]\[(\d+),(\d+)\]/.exec(attr(m[0], 'bounds'));
        if (!b) continue;
        nodes.push({
          text: attr(m[0], 'text'),
          desc: attr(m[0], 'content-desc'),
          rid: attr(m[0], 'resource-id'),
          cls: attr(m[0], 'class'),
          clickable: attr(m[0], 'clickable') === 'true',
          x1: +b[1], y1: +b[2], x2: +b[3], y2: +b[4],
        });
      }
      if (nodes.length) return nodes;
    } catch {
      /* retried */
    }
    await sleep(800);
  }
  return [];
}

const label = (n: UiNode): string => (n.text || n.desc).trim();
export const screenText = (nodes: UiNode[]): string[] => nodes.map(label).filter(Boolean);

export function findNode(nodes: UiNode[], match: RegExp | ((n: UiNode) => boolean)): UiNode | undefined {
  const f = typeof match === 'function' ? match : (n: UiNode) => match.test(label(n));
  return nodes.find(f);
}

export async function waitForNode(
  match: RegExp | ((n: UiNode) => boolean),
  timeoutMs: number,
): Promise<UiNode | undefined> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const hit = findNode(await dumpUi(), match);
    if (hit) return hit;
    await sleep(1000);
  }
  return undefined;
}

/** Maps a device point onto the demo window's screen image. */
async function toWindow(page: Page, x: number, y: number): Promise<{ x: number; y: number } | null> {
  const box = await page.locator('#device').boundingBox().catch(() => null);
  if (!box) return null;
  const sc = await screenSize();
  return { x: box.x + (x / sc.w) * box.width, y: box.y + (y / sc.h) * box.height };
}

/** Taps a node: the cursor glides to it on the window and clicks, then the device gets the tap. */
export async function tapNode(page: Page, n: UiNode): Promise<void> {
  const x = Math.round((n.x1 + n.x2) / 2);
  const y = Math.round((n.y1 + n.y2) / 2);
  if (!isFast()) {
    const w = await toWindow(page, x, y);
    if (w) {
      await humanGlide(page, w.x, w.y);
      await humanClick(page);
    }
  }
  await adb(['shell', 'input', 'tap', String(x), String(y)]);
}

/** `adb shell input text` escaping: spaces as %s, shell metacharacters backslashed. */
function inputTextArg(s: string): string {
  return s.replace(/([\\"'`$&|;<>()*?!#~^{}[\]])/g, '\\$1').replace(/ /g, '%s');
}

/** AUTORECORDER §1: on the emulator the prompt is pasted in one go. ANDROID_TYPE=human types it. */
export async function pastePrompt(text: string): Promise<void> {
  if ((process.env.ANDROID_TYPE || '').toLowerCase() === 'human') {
    for (const ch of text) {
      await adb(['shell', 'input', 'text', ch === ' ' ? '%s' : inputTextArg(ch)]);
      await sleep(60 + Math.random() * 90);
    }
    return;
  }
  await adb(['shell', 'input', 'text', inputTextArg(text)]);
}

/** Opens one doc page's screen on a fresh app. Dismisses a system "isn't responding" dialog first. */
export async function openPageScreen(id: string): Promise<void> {
  const anr = findNode(await dumpUi(), /isn.t responding/i);
  if (anr) {
    const wait = findNode(await dumpUi(), /^Wait$/);
    if (wait) await adb(['shell', 'input', 'tap', String((wait.x1 + wait.x2) >> 1), String((wait.y1 + wait.y2) >> 1)]);
  }
  await adb(['shell', 'am', 'force-stop', APP_PACKAGE]);
  await adb(['shell', 'am', 'start', '-W', '-a', 'android.intent.action.VIEW', '-d', `copilotqa://page/${id}`, APP_PACKAGE], 90_000);
}

const RED_BOX = /^(Render Error|Uncaught Error|Unhandled JS Exception|Possible Unhandled Promise Rejection)/i;

/** Fails the take when React Native shows its red box. Returns its first lines. */
export function redBox(nodes: UiNode[]): string | undefined {
  const i = nodes.findIndex((n) => RED_BOX.test(label(n)));
  if (i < 0) return undefined;
  return screenText(nodes.slice(i, i + 4)).join(' | ').slice(0, 300);
}

/** Puts the reply the action read into the window's hidden #reply (probe result.json; never on screen). */
async function noteReply(page: Page, text: string): Promise<void> {
  await page.evaluate((t) => {
    const el = document.getElementById('reply');
    if (el) el.textContent = t;
  }, text).catch(() => {});
}

/**
 * Waits until the screen shows new text after `before` and then holds still for three reads.
 * Returns the new text lines (empty when nothing new arrived before the cap).
 */
export async function waitForSettledReply(before: Set<string>, prompt: string, capMs: number): Promise<{ added: string[]; nodes: UiNode[] }> {
  const end = Date.now() + capMs;
  let last = '';
  let still = 0;
  let nodes: UiNode[] = [];
  let added: string[] = [];
  while (Date.now() < end) {
    await sleep(2000);
    nodes = await dumpUi();
    if (redBox(nodes)) return { added, nodes };
    added = screenText(nodes).filter((t) => !before.has(t) && t !== prompt && !/^(Send|↑|Replying\.\.\.|Stop)$/i.test(t));
    const sig = screenText(nodes).join('\n');
    if (added.length && sig === last) {
      if (++still >= 3) break;
    } else still = 0;
    last = sig;
  }
  return { added, nodes };
}

/** What a page must show once the reply is in (beyond any reply text). */
export const DEVICE_EXPECT: Record<string, { text: RegExp; what: string }> = {
  'frontend-tools': { text: /Current filter: open/, what: 'Current filter changes to open' },
  'tool-rendering': { text: /°/, what: 'the weather card with the temperature' },
  'state-rendering': { text: /^[1-9]\d* of \d+ complete/, what: 'the research counter moving (n of total complete)' },
  'shared-state': { text: /^• /, what: 'a note in NotesCard' },
  'rendering-in-app': { text: /Write the launch post/, what: 'the new task on the board' },
  'agent-readonly': { text: /Alex/, what: 'the reply naming the user from the context' },
  subagents: { text: /^Delegations \([1-9]/, what: 'delegations in the log' },
};

/** Before the prompt: what to tap so a composer is on screen (a bottom sheet behind a button). */
const OPEN_FIRST: Record<string, RegExp> = {
  'rendering-in-app': /^ASK THE ASSISTANT$/i,
};

/** After the reply: a card to answer (HITL), then the follow-up reply. */
const ANSWER: Record<string, RegExp> = {
  'human-in-the-loop': /^(Tue 9 AM)$/,
  'governed-actions': /^REJECT$/i,
};

async function tapComposer(page: Page, nodes: UiNode[]): Promise<boolean> {
  const input = findNode(nodes, (n) => /EditText/.test(n.cls));
  if (!input) return false;
  await tapNode(page, input);
  return true;
}

async function tapSend(page: Page): Promise<void> {
  const nodes = await dumpUi();
  // The quickstart-style chats label it "Send"; the rendered CopilotChat from /components draws "↑"
  // with testID "send-button" (resource-id on Android).
  const send =
    findNode(nodes, /^Send$/i) ??
    findNode(nodes, (n) => /send-button/.test(n.rid)) ??
    findNode(nodes, /^↑$/) ??
    findNode(nodes, (n) => /send/i.test(n.desc));
  if (send) await tapNode(page, send);
  else await adb(['shell', 'input', 'keyevent', '66']); // no labelled button: Enter
}

/** The standard RN take: open the screen, paste the prompt, send, wait for the reply and the page's UI. */
export const runAndroidChat: PageActionHandler = async (page: Page, config: PageRecordConfig, _root: string, ctx: ActionContext) => {
  await openPageScreen(config.id);
  const cap = ctx.timeouts.replyStartMs + ctx.timeouts.replyStreamMs;

  if (OPEN_FIRST[config.id]) {
    const btn = await waitForNode(OPEN_FIRST[config.id], ctx.timeouts.chatReadyMs);
    if (!btn) return ctx.fail(`button ${OPEN_FIRST[config.id]} never appeared`);
    await tapNode(page, btn);
    await sleep(1500);
  }
  const ready = await waitForNode((n) => /EditText/.test(n.cls), ctx.timeouts.chatReadyMs);
  void checkpoint('composer', 'a text input on the screen', () => ready ? 'seen' : null);
  if (!ready) {
    const nodes = await dumpUi();
    return ctx.fail(redBox(nodes) ? `red box: ${redBox(nodes)}` : 'the chat composer never appeared');
  }
  await sleep(isFast() ? 300 : 1200);
  const before = new Set(screenText(await dumpUi()));
  await tapComposer(page, await dumpUi());
  await pastePrompt(config.prompt);
  await sleep(isFast() ? 300 : 900);
  await adb(['shell', 'input', 'keyevent', '111']).catch(() => {}); // close the keyboard (ESCAPE) so Send is visible
  await tapSend(page);

  let { added, nodes } = await waitForSettledReply(before, config.prompt, cap);
  const box = redBox(nodes);
  if (box) return ctx.fail(`red box: ${box}`);
  void checkpoint('reply', 'new text after the prompt', () => added.join(' / ').slice(0, 200) || null);
  if (!added.length) return ctx.fail('no reply appeared on the device');

  if (ANSWER[config.id]) {
    const btn = findNode(nodes, ANSWER[config.id]) ?? (await waitForNode(ANSWER[config.id], 30_000));
    void checkpoint('card', `${ANSWER[config.id]} on screen`, () => btn ? label(btn) : null);
    if (!btn) return ctx.fail(`the card's ${ANSWER[config.id]} never rendered`);
    const seen = new Set(screenText(nodes));
    await tapNode(page, btn);
    ({ added, nodes } = await waitForSettledReply(seen, config.prompt, cap));
    if (redBox(nodes)) return ctx.fail(`red box: ${redBox(nodes)}`);
    if (!added.length) return ctx.fail('no follow-up after answering the card');
  }

  const want = DEVICE_EXPECT[config.id];
  if (want) {
    const hit = findNode(nodes, want.text);
    void checkpoint(`ui:${config.id}`, want.what, () => hit ? label(hit) : null);
    if (!hit) ctx.fail(`${want.what} never showed`);
  }
  await noteReply(page, added.join('\n'));
  if (!isFast()) await sleep(2500);
};

/** Programmatic Control: no composer; the page's "Run agent" button sends the doc's own message. */
export const runAndroidButton: PageActionHandler = async (page, config, _root, ctx) => {
  await openPageScreen(config.id);
  const btn = await waitForNode(/^RUN AGENT$/i, ctx.timeouts.chatReadyMs);
  void checkpoint('button', 'Run agent', () => btn ? label(btn) : null);
  if (!btn) return ctx.fail('the Run agent button never appeared');
  const before = new Set(screenText(await dumpUi()));
  await tapNode(page, btn);
  const { added, nodes } = await waitForSettledReply(before, '', ctx.timeouts.replyStartMs + ctx.timeouts.replyStreamMs);
  if (redBox(nodes)) return ctx.fail(`red box: ${redBox(nodes)}`);
  const reply = added.filter((t) => !/^(RUN AGENT|STOP)$/i.test(t));
  void checkpoint('reply', 'the last assistant message under the buttons', () => reply.join(' / ').slice(0, 200) || null);
  if (!reply.length) return ctx.fail('no assistant message appeared under the buttons');
  await noteReply(page, reply.join('\n'));
  if (!isFast()) await sleep(2500);
};

/**
 * Multimodal Attachments: an image is put on the device, picked with the page's Attach button (the
 * system document picker), then the prompt is sent with it.
 */
export const runAndroidAttach: PageActionHandler = async (page, config, root, ctx) => {
  const img = join(root, 'MyCopilotApp', 'android', 'app', 'src', 'main', 'res', 'mipmap-xxxhdpi', 'ic_launcher.png');
  await adb(['push', img, '/sdcard/Download/qa-photo.png']);
  await adb(['shell', 'am', 'broadcast', '-a', 'android.intent.action.MEDIA_SCANNER_SCAN_FILE', '-d', 'file:///sdcard/Download/qa-photo.png']).catch(() => {});
  await openPageScreen(config.id);
  const attach = await waitForNode(/^Attach$/, ctx.timeouts.chatReadyMs);
  if (!attach) return ctx.fail('the Attach button never appeared');
  await tapNode(page, attach);
  const file = await waitForNode(/qa-photo/, 30_000);
  void checkpoint('picker', 'qa-photo.png in the document picker', () => file ? label(file) : null);
  if (!file) return ctx.fail('the document picker never showed the image');
  await tapNode(page, file);
  await sleep(3000);
  return runAfterOpen(page, config, ctx);
};

async function runAfterOpen(page: Page, config: PageRecordConfig, ctx: ActionContext): Promise<void> {
  const nodes0 = await dumpUi();
  if (redBox(nodes0)) return ctx.fail(`red box: ${redBox(nodes0)}`);
  const before = new Set(screenText(nodes0));
  await tapComposer(page, nodes0);
  await pastePrompt(config.prompt);
  await adb(['shell', 'input', 'keyevent', '111']).catch(() => {});
  await tapSend(page);
  const { added, nodes } = await waitForSettledReply(before, config.prompt, ctx.timeouts.replyStartMs + ctx.timeouts.replyStreamMs);
  if (redBox(nodes)) return ctx.fail(`red box: ${redBox(nodes)}`);
  void checkpoint('reply', 'new text after the prompt', () => added.join(' / ').slice(0, 200) || null);
  if (!added.length) return ctx.fail('no reply appeared on the device');
  await noteReply(page, added.join('\n'));
  if (!isFast()) await sleep(2500);
}
