import type { Page } from '@playwright/test';
import {
  FLOWCHART,
  WIDE_FLOWCHART,
  addDiagrams,
  dialog,
  enhance,
  enhanceWithZoom,
  expect,
  openHarness,
  test,
} from './helpers';

const group = (page: Page) => page.getByRole('group', { name: 'Zoom' });
const button = (page: Page, name: string) => group(page).getByRole('button', { name, exact: true });

/** The box of the first match, unrounded. */
const box = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return { x, y, width, height };
    });
const copyBox = (page: Page) => box(page, '.mermaid-lightbox-inner > *');
const copyWidth = async (page: Page) => (await copyBox(page)).width;

/** Wait for a zoom to end at `width`. */
const expectWidth = (page: Page, width: number) =>
  expect.poll(async () => Math.abs((await copyWidth(page)) - width)).toBeLessThan(0.5);

/** The client point at the middle of the scrolling element. */
async function middle(page: Page) {
  const view = await box(page, '.mermaid-lightbox-inner');
  return { x: view.x + view.width / 2, y: view.y + view.height / 2 };
}

/** Zoom in a step, and check that the content in the middle of the view stays there. */
async function expectZoomInKeepsMiddle(page: Page) {
  const before = await copyBox(page);
  const from = await middle(page);
  const fx = (from.x - before.x) / before.width;
  const fy = (from.y - before.y) / before.height;
  await button(page, 'Zoom in').click();
  await expectWidth(page, before.width * 1.25);
  const after = await copyBox(page);
  const to = await middle(page);
  expect(Math.abs(after.x + fx * after.width - to.x)).toBeLessThanOrEqual(2);
  expect(Math.abs(after.y + fy * after.height - to.y)).toBeLessThanOrEqual(2);
}

/** The panel's box, and the space inside the dialog's padding. */
const panelAndSpace = (page: Page) =>
  dialog(page).evaluate((el) => {
    const { paddingLeft, paddingTop } = getComputedStyle(el);
    const outer = el.getBoundingClientRect();
    const panel = el.querySelector('.mermaid-lightbox-panel')!.getBoundingClientRect();
    return {
      panel: { width: panel.width, height: panel.height },
      space: {
        width: outer.width - 2 * parseFloat(paddingLeft),
        height: outer.height - 2 * parseFloat(paddingTop),
      },
    };
  });

test.describe('zoom', () => {
  test.beforeEach(async ({ page, mermaidMajor }) => {
    await openHarness(page, mermaidMajor);
  });

  /** Draw `source`, turn zoom on and open the enlarged view. */
  async function openZoomed(page: Page, source = FLOWCHART) {
    await addDiagrams(page, [source]);
    await enhanceWithZoom(page);
    await page.locator('.mermaid-enlarge').click();
    await expect(group(page)).toBeVisible();
  }

  test('shows three named buttons at the bottom centre of the panel', async ({ page }) => {
    await openZoomed(page);
    await expect(group(page).getByRole('button')).toHaveCount(3);
    for (const name of ['Zoom out', 'Fit to view', 'Zoom in']) {
      await expect(button(page, name)).toBeVisible();
    }
    const panel = await box(page, '.mermaid-lightbox-panel');
    const pill = await box(page, '.mermaid-lightbox-zoom');
    expect(Math.abs(pill.x + pill.width / 2 - (panel.x + panel.width / 2))).toBeLessThanOrEqual(2);
    // 1.75rem above the panel's edge, once it has risen in.
    await expect
      .poll(async () => {
        const { y, height } = await box(page, '.mermaid-lightbox-zoom');
        return Math.abs(panel.y + panel.height - (y + height) - 28);
      })
      .toBeLessThanOrEqual(1);
  });

  test('fills the dialog with the panel', async ({ page }) => {
    await openZoomed(page);
    const { panel, space } = await panelAndSpace(page);
    expect(Math.abs(panel.width - space.width)).toBeLessThanOrEqual(1);
    expect(Math.abs(panel.height - space.height)).toBeLessThanOrEqual(1);
  });

  test('without zoom the panel shrinks to the diagram and has no buttons', async ({ page }) => {
    await addDiagrams(page, [FLOWCHART]);
    await enhance(page);
    await page.locator('.mermaid-enlarge').click();
    await expect(dialog(page)).toBeVisible();
    await expect(page.locator('.mermaid-lightbox-zoom')).toHaveCount(0);
    const { panel, space } = await panelAndSpace(page);
    expect(panel.height).toBeLessThan(space.height - 1);
  });

  test('zooms in a step and keeps the middle of the view in place', async ({ page }) => {
    await openZoomed(page);
    await expectZoomInKeepsMiddle(page);
    // And again from somewhere other than the middle of the diagram.
    await page.locator('.mermaid-lightbox-inner').evaluate((el) => el.scrollBy(-80, 0));
    await expectZoomInKeepsMiddle(page);
  });

  test('keeps the focus on a button that dims, and the keys working', async ({ page }) => {
    await openZoomed(page);
    const opening = await copyWidth(page);
    const fit = button(page, 'Fit to view');
    await fit.focus();
    await page.keyboard.press('+');
    await expectWidth(page, opening * 1.25);
    await expect(fit).not.toHaveAttribute('aria-disabled');
    await page.keyboard.press('Enter');
    await expect(fit).toHaveAttribute('aria-disabled', 'true');
    await expect(fit).toBeFocused();
    await expectWidth(page, opening);
    await page.keyboard.press('+');
    await expectWidth(page, opening * 1.25);
  });

  test('keeps the keys working after a click on the diagram', async ({ page }) => {
    await openZoomed(page);
    const opening = await copyWidth(page);
    const { x, y } = await middle(page);
    await page.mouse.click(x, y);
    await page.keyboard.press('+');
    await expectWidth(page, opening * 1.25);
  });

  test('does not glide with reduced motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openZoomed(page);
    const [before, after] = await page.evaluate(async () => {
      const copy = document.querySelector('.mermaid-lightbox-inner svg')!;
      const width = () => copy.getBoundingClientRect().width;
      const before = width();
      document.querySelector<HTMLElement>('.mermaid-lightbox-zoom-in')!.click();
      await new Promise((resolve) => requestAnimationFrame(resolve));
      return [before, width()] as const;
    });
    expect(after / before).toBeCloseTo(1.25, 2);
  });

  test("keeps the reader's scale when the window changes size", async ({ page }) => {
    await openZoomed(page);
    const zoomed = (await copyWidth(page)) * 1.25;
    await button(page, 'Zoom in').click();
    await expectWidth(page, zoomed);
    const { width: panelBefore } = await box(page, '.mermaid-lightbox-panel');
    await page.setViewportSize({ width: 1000, height: 700 });
    await expect
      .poll(async () => (await box(page, '.mermaid-lightbox-panel')).width)
      .toBeLessThan(panelBefore);
    // The core sizes the diagram again on `resize`, which comes before a frame.
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(resolve)));
    await expectWidth(page, zoomed);
  });

  test('brings the whole of a wide diagram into view on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openZoomed(page, WIDE_FLOWCHART);
    const view = await box(page, '.mermaid-lightbox-inner');
    expect(await copyWidth(page)).toBeGreaterThan(view.width);
    await button(page, 'Fit to view').click();
    await expectWidth(page, view.width);
    await expect(button(page, 'Zoom out')).toHaveAttribute('aria-disabled', 'true');
  });

  test('Tab reaches the buttons after the close button', async ({ page }) => {
    await openZoomed(page);
    await dialog(page).getByRole('button', { name: 'Close enlarged diagram' }).focus();
    for (const name of ['Zoom out', 'Fit to view', 'Zoom in']) {
      await page.keyboard.press('Tab');
      await expect(button(page, name)).toBeFocused();
    }
  });

  test('leaves an image that is already at its largest as it is without zoom', async ({ page }) => {
    /** Open the image with or without zoom, and measure the panel and the copy. */
    const measure = async (withZoom: boolean) => {
      await page.evaluate(async (withZoom) => {
        const globals = window as unknown as {
          MermaidLightbox: { enhanceImages(options?: object): { destroy(): void } };
          MermaidLightboxZoom: { zoom(): unknown };
          images?: { destroy(): void };
        };
        globals.images?.destroy();
        const img = document.createElement('img');
        img.alt = 'A small square';
        img.src = `data:image/svg+xml,${encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="teal"/></svg>',
        )}`;
        document.getElementById('main')!.replaceChildren(img);
        await img.decode();
        globals.images = globals.MermaidLightbox.enhanceImages(
          withZoom ? { zoom: globals.MermaidLightboxZoom.zoom() } : {},
        );
      }, withZoom);
      await page.getByRole('button', { name: 'Enlarge image: A small square' }).click();
      await expect(dialog(page)).toBeVisible();
      return { panel: await box(page, '.mermaid-lightbox-panel'), copy: await copyBox(page) };
    };

    const plain = await measure(false);
    await page.keyboard.press('Escape');
    await expect(dialog(page)).toBeHidden();
    const zoomed = await measure(true);
    expect(zoomed).toEqual(plain);
    expect(zoomed.copy.width).toBe(200);
    await expect(dialog(page)).not.toHaveClass(/mermaid-lightbox-zoomable/);
    await expect(page.locator('.mermaid-lightbox-zoom')).toBeHidden();

    // Were the key to zoom, reduced motion would make it do so at once.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.keyboard.press('+');
    expect(await copyBox(page)).toEqual(plain.copy);
  });
});
