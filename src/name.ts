/** Shows a button's `aria-label` in a chip. See tooltip.css. */
const TIP_CLASS = 'mermaid-lightbox-tip';

/** Set an attribute only if that changes it, so that a scan of a settled page writes nothing. */
export const setAttribute = (el: Element, name: string, value: string) => {
  if (el.getAttribute(name) !== value) el.setAttribute(name, value);
};

/**
 * Name an icon button for assistive technology, and for everyone else with a
 * tooltip: the library's chip, or `title`. Never both, or two would show.
 */
export const nameButton = (button: Element, name: string, tooltips: boolean) => {
  setAttribute(button, 'aria-label', name);
  if (button.classList.contains(TIP_CLASS) !== tooltips) button.classList.toggle(TIP_CLASS);
  if (tooltips) button.removeAttribute('title');
  else setAttribute(button, 'title', name);
};

/**
 * Focus moved by a script says nothing about what the user is after, so keep the
 * chip closed until the button is focused again. Safari takes any such focus
 * for the keyboard's, and would leave the chip over the content after each click.
 */
export const quietTip = (button: Element) => {
  const { classList } = button;
  classList.add(`${TIP_CLASS}-quiet`);
  button.addEventListener('blur', () => classList.remove(`${TIP_CLASS}-quiet`), { once: true });
};
