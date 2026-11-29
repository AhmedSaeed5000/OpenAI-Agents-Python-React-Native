/**
 * Page id -> action. OpenAI Agents (Python) + React Native: every page runs on the Android emulator
 * (actions/android.actions.ts); pages not listed run the standard chat take on the device.
 * Only working pages are filmed; a take that fails is not delivered.
 */
import { type ActionContext, type PageActionHandler, type PageRecordConfig } from '../core/types';
import { type Page } from 'playwright';
import { runAndroidAttach, runAndroidButton, runAndroidChat } from './android.actions';

/** Keys are page ids from `config/pages.config.ts`. Doctor flags any orphans. */
export const ACTION_MAP: Record<string, PageActionHandler> = {
  'programmatic-control': runAndroidButton,
  multimodal: runAndroidAttach,
};

export async function executePageAction(
  page: Page,
  config: PageRecordConfig,
  rootPath: string,
  ctx: ActionContext,
): Promise<void> {
  // No waitForPageReady here: the browser page is the demo window (an image of the device), not the app.
  const handler = ACTION_MAP[config.id] ?? runAndroidChat;
  await handler(page, config, rootPath, ctx);
}
