import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Clicks a control that sends a mutation and waits until the server has answered it.
 *
 * Navigating while the request is in flight cancels it, and an anonymous first mutation is the
 * response that sets the cart cookie: if the page moves on before it arrives, the browser never
 * stores the cookie and the next page renders an empty cart. Waiting for the UI to change is not
 * enough, because the button only shows a spinner while the request is pending.
 */
export async function clickAndAwaitMutation(page: Page, control: Locator, path: string) {
  const response = page.waitForResponse(
    (r) => r.request().method() !== 'GET' && new URL(r.url()).pathname === path,
  );
  await control.click();
  const answered = await response;
  expect(answered.ok(), `${path} answered ${answered.status()}`).toBe(true);
}
