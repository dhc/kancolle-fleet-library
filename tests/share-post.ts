import type { Page } from '@playwright/test';

export async function sharePost(page: Page, source: string, file = false) {
  await page.evaluate(async ({ source, file }) => {
    await navigator.serviceWorker.ready;
    if (!navigator.serviceWorker.controller) {
      await new Promise<void>(resolve => navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), { once: true }));
    }
    const form = document.createElement('form');
    form.method = 'POST';
    form.enctype = 'multipart/form-data';
    form.action = 'share-target';
    if (file) {
      const input = document.createElement('input');
      input.name = 'deck';
      input.type = 'file';
      const files = new DataTransfer();
      files.items.add(new File([source], 'fleet.json', { type: 'application/json' }));
      input.files = files.files;
      form.append(input);
    } else {
      const input = document.createElement('textarea');
      input.name = 'text';
      input.value = source;
      form.append(input);
    }
    document.body.append(form);
    // A navigational POST exercises the same worker and redirect as the installed share target.
    HTMLFormElement.prototype.submit.call(form);
  }, { source, file });
  await page.waitForURL(url => url.searchParams.has('share') || url.searchParams.has('share-error'));
}
