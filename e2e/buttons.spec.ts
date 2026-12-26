import type { Page } from '@playwright/test';
import {
  FLOWCHART,
  addDiagrams,
  enhance,
  enhanceWithZoom,
  expect,
  openHarness,
  test,
} from './helpers';

const PILL = '.mermaid-lightbox-zoom';
const ENLARGE = '.mermaid-enlarge';
const SOURCE = '.mermaid-source-toggle';
const CLOSE = '.mermaid-lightbox-close';
const BUTTONS = [ENLARGE, SOURCE, CLOSE];

test.beforeEach(async ({ page, mermaidMajor }) => {
  await openHarness(page, mermaidMajor);
});

/** A drawn diagram with both of its buttons: the library sees the source first. */
async function setup(page: Page, options: Record<string, unknown> = {}, zoom = false) {
  await (zoom ? enhanceWithZoom(page, {}, options) : enhance(page, options));
  await addDiagrams(page, [FLOWCHART]);
  await expect(page.locator(SOURCE)).toBeVisible();
}

const look = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => {
    const { backgroundColor, color, borderTopLeftRadius, width, height } = getComputedStyle(el);
    return {
      background: backgroundColor,
      color,
      radius: parseFloat(borderTopLeftRadius),
      width: parseFloat(width),
      height: parseFloat(height),
    };
  });

/** A button's name chip: how much of it shows, and the box it takes, from its computed insets. */
const chip = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => {
    const style = getComputedStyle(el, '::after');
    const button = el.getBoundingClientRect();
    const right = button.right - parseFloat(style.right);
    const top = button.top + parseFloat(style.top);
    return {
      // Some engines give the function and not what it comes to.
      text: style.content.replace('attr(aria-label)', `"${el.getAttribute('aria-label')}"`),
      opacity: style.display === 'none' ? 0 : Number(style.opacity),
      left: right - parseFloat(style.width),
      right,
      top,
      bottom: top + parseFloat(style.height),
      below: top - button.bottom,
    };
  });

const shown = async (page: Page, selector: string) =>
  expect.poll(async () => (await chip(page, selector)).opacity).toBe(1);

/** How far the content of an element reaches past it, across and down. 0 is no scrollbar. */
const overflow = (page: Page, selector: string) =>
  page.locator(selector).evaluate((el) => ({
    across: Math.max(0, el.scrollWidth - el.clientWidth),
    down: Math.max(0, el.scrollHeight - el.clientHeight),
  }));
/** The page may be longer than the screen, but not wider. */
const expectNoSidewaysScroll = async (page: Page) =>
  expect((await overflow(page, 'html')).across).toBe(0);

for (const colorScheme of ['light', 'dark'] as const) {
  test(`the buttons are round and look like the zoom pill in ${colorScheme} mode`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme });
    await page.addStyleTag({ content: ':root { color-scheme: light dark; }' });
    await setup(page, {}, true);
    await page.locator(ENLARGE).click();
    const pill = await look(page, PILL);
    for (const selector of BUTTONS) {
      const button = await look(page, selector);
      expect(button.background, selector).toBe(pill.background);
      expect(button.color, selector).toBe(pill.color);
      expect(button.radius, selector).toBeGreaterThanOrEqual(button.width / 2);
      expect([button.width, button.height], selector).toEqual(
        selector === CLOSE ? [40, 40] : [36, 36],
      );
    }
  });
}

for (const dir of ['ltr', 'rtl'] as const) {
  for (const placement of ['wrap', 'inside'] as const) {
    test(`hover shows the buttons' names inside a phone's screen: ${placement}, ${dir}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.evaluate((dir) => (document.documentElement.dir = dir), dir);
      // Boxes that would scroll if a name reached out of them.
      await page.addStyleTag({ content: '#main, pre.mermaid { overflow: auto; }' });
      await setup(page, { placement });
      const settled = async () => {
        await expectNoSidewaysScroll(page);
        expect(await overflow(page, '#main')).toEqual({ across: 0, down: 0 });
        expect(await overflow(page, 'pre.mermaid')).toEqual({ across: 0, down: 0 });
      };
      const shows = async (selector: string, text: string) => {
        expect((await chip(page, selector)).opacity).toBe(0);
        await page.locator(selector).hover();
        await shown(page, selector);
        const name = await chip(page, selector);
        expect(name.text).toBe(`"${text}"`);
        expect(name.below).toBeCloseTo(8, 0);
        expect(name.left).toBeGreaterThanOrEqual(0);
        expect(name.right).toBeLessThanOrEqual(390);
        expect(name.top).toBeGreaterThanOrEqual(0);
        expect(name.bottom).toBeLessThanOrEqual(844);
        await settled();
      };
      await settled();
      await shows(SOURCE, 'Show flowchart source');
      await shows(ENLARGE, 'Enlarge flowchart');
      await page.locator(ENLARGE).click();
      await shows(CLOSE, 'Close enlarged diagram');
      expect(await overflow(page, 'dialog.mermaid-lightbox')).toEqual({ across: 0, down: 0 });
    });
  }
}

/** Call `enhanceImages()` or `enhanceLightbox()` on `html`. */
const enhanceHtml = (page: Page, call: string, html: string, options: object = {}) =>
  page.evaluate(
    ({ call, html, options }) => {
      document.getElementById('main')!.innerHTML = html;
      const { MermaidLightbox } = window as unknown as {
        MermaidLightbox: Record<string, (options: object) => unknown>;
      };
      MermaidLightbox[call]!(options);
    },
    { call, html, options },
  );

const image = (width: number, alt: string) =>
  `<img width="${width}" height="80" alt="${alt}" src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='800' height='600'/%3E">`;

test.describe('images and other elements name their button with `title`', () => {
  test.beforeEach(({ page }) => page.setViewportSize({ width: 390, height: 844 }));

  const expectTitle = async (page: Page, selector: string, title: string) => {
    await page.locator(selector).hover();
    await expect(page.locator(selector)).toHaveAttribute('title', title);
    await expect(page.locator(selector)).toHaveAttribute('aria-label', title);
    expect((await chip(page, selector)).text).toBe('none');
  };

  test('a short table in a box that scrolls sideways gets no scrollbar', async ({ page }) => {
    await enhanceHtml(
      page,
      'enhanceLightbox',
      '<div id="box" style="overflow-x: auto"><table aria-label="Prices" style="width: 200px; height: 46px"><tr><td>1</td></tr></table></div>',
      { selector: 'table' },
    );
    // The button itself is 44px down, so it fits.
    expect(await overflow(page, '#box')).toEqual({ across: 0, down: 0 });
    await expectTitle(page, ENLARGE, 'Enlarge: Prices');
    expect(await overflow(page, '#box')).toEqual({ across: 0, down: 0 });
  });

  for (const dir of ['ltr', 'rtl'] as const) {
    test(`a narrow image at the left edge: ${dir}`, async ({ page }) => {
      await page.evaluate((dir) => (document.documentElement.dir = dir), dir);
      const style = 'position: absolute; left: 0; top: 0';
      await enhanceHtml(
        page,
        'enhanceImages',
        `<div style="${style}">${image(100, 'A cat asleep on a warm windowsill')}</div>`,
      );
      await expectNoSidewaysScroll(page);
      await expectTitle(page, ENLARGE, 'Enlarge image: A cat asleep on a warm windowsill');
      await expectNoSidewaysScroll(page);
    });
  }

  test('two columns of images', async ({ page }) => {
    await page.evaluate(() => (document.documentElement.dir = 'rtl'));
    await enhanceHtml(
      page,
      'enhanceImages',
      `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 8px; direction: ltr; margin-inline: -24px">${image(160, 'The first of two photos')}${image(160, 'The second of two photos')}</div>`,
    );
    const left = `span:first-child > ${ENLARGE}`;
    await expectNoSidewaysScroll(page);
    await expectTitle(page, left, 'Enlarge image: The first of two photos');
    await expectNoSidewaysScroll(page);
  });

  test("the dialog's close button still has a chip", async ({ page }) => {
    await enhanceHtml(page, 'enhanceImages', image(300, 'A cat'));
    await page.locator(ENLARGE).click();
    await page.locator(CLOSE).hover();
    await shown(page, CLOSE);
    await page.keyboard.press('Escape');
    await expect(page.locator(ENLARGE)).toBeFocused();
    await expect(page.locator(ENLARGE)).toHaveAttribute('class', 'mermaid-enlarge');
  });
});

test('a long name wraps', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await setup(page, { labels: { 'flowchart-v2': 'a very long name '.repeat(8).trim() } });
  await page.locator(ENLARGE).hover();
  await expect.poll(async () => (await chip(page, ENLARGE)).opacity).toBe(1);
  expect((await chip(page, ENLARGE)).left).toBeGreaterThanOrEqual(0);
});

test('without tooltips the buttons have titles and no chips', async ({ page }) => {
  await setup(page, { tooltips: false });
  await page.locator(ENLARGE).hover();
  expect((await chip(page, ENLARGE)).text).toBe('none');
  await expect(page.locator(ENLARGE)).toHaveAttribute('title', 'Enlarge flowchart');
});

test('keyboard focus shows a ring and the name', async ({ page }) => {
  await setup(page);
  const outline = (selector: string) =>
    page.locator(selector).evaluate((el) => {
      const { outlineStyle, outlineWidth, outlineColor, color } = getComputedStyle(el);
      return { outlineStyle, outlineWidth, inIconColour: outlineColor === color };
    });
  const ring = { outlineStyle: 'solid', outlineWidth: '2px', inIconColour: true };
  // A key first, so that focus() counts as the keyboard's: WebKit doesn't Tab to buttons.
  await page.keyboard.press('Shift');
  for (const selector of [ENLARGE, SOURCE]) {
    await page.locator(selector).focus();
    expect(await outline(selector), selector).toEqual(ring);
    await expect.poll(async () => (await chip(page, selector)).opacity).toBe(1);
  }
  await page.locator(ENLARGE).focus();
  await page.keyboard.press('Enter');
  await expect(page.locator(CLOSE)).toBeFocused();
  expect(await outline(CLOSE)).toEqual(ring);
  await page.locator(CLOSE).blur();
  await page.locator(CLOSE).focus();
  await expect.poll(async () => (await chip(page, CLOSE)).opacity).toBe(1);
});

test('opening and closing leaves no name showing, whichever button gets the focus', async ({
  page,
}) => {
  // Without a transition, a name that is to show does so at once.
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await setup(page);
  await page.locator('pre.mermaid > svg').click();
  await expect(page.locator(CLOSE)).toBeFocused();
  expect((await chip(page, CLOSE)).opacity).toBe(0);
  await page.keyboard.press('Escape');
  await expect(page.locator(ENLARGE)).toBeFocused();
  expect((await chip(page, ENLARGE)).opacity).toBe(0);
  await page.locator(ENLARGE).hover();
  await expect.poll(async () => (await chip(page, ENLARGE)).opacity).toBe(1);
});

test('forced colours draw an edge around the buttons', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'only Chromium emulates forced colours in full');
  await page.emulateMedia({ forcedColors: 'active' });
  await setup(page);
  await page.locator(ENLARGE).click();
  for (const selector of BUTTONS) {
    await expect(page.locator(selector)).toHaveCSS('border-top-width', '1px');
    await expect(page.locator(selector)).toHaveCSS('border-top-style', 'solid');
  }
});

test('a page can restyle every control from the root', async ({ page }) => {
  await page.addStyleTag({
    content: `:root {
      --mermaid-lightbox-control-bg: rgb(1, 2, 3);
      --mermaid-lightbox-control-text: rgb(4, 5, 6);
      --mermaid-lightbox-control-radius: 7px;
    }`,
  });
  await setup(page, {}, true);
  await page.locator(ENLARGE).click();
  for (const selector of [...BUTTONS, PILL]) {
    expect(await look(page, selector), selector).toMatchObject({
      background: 'rgb(1, 2, 3)',
      color: 'rgb(4, 5, 6)',
      radius: 7,
    });
  }
});
