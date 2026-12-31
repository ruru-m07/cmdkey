const MARGIN = 4;

/**
 * Scrolls the nearest scroll container just far enough to show `node`.
 *
 * `scrollIntoView` honors the container's scroll padding, which left a wide gap
 * at one edge. The first row of a section also reveals the label above it, and
 * the ends of the list scroll flush.
 */
export function revealItem(node: HTMLElement, container: HTMLElement | null): void {
  if (container == null) {
    node.scrollIntoView({ block: "nearest" });
    return;
  }
  const box = container.getBoundingClientRect();
  const rect = node.getBoundingClientRect();
  const label = node.previousElementSibling;
  const labelHeight =
    label instanceof HTMLElement && label.dataset.slot === "group-label"
      ? label.getBoundingClientRect().height
      : 0;
  const top = rect.top - labelHeight - MARGIN;
  const bottom = rect.bottom + MARGIN;
  if (top < box.top) container.scrollTop += top - box.top;
  else if (bottom > box.bottom) container.scrollTop += bottom - box.bottom;

  // A windowed list renders only some rows, so the ends are known from aria-posinset.
  const position = Number(node.getAttribute("aria-posinset"));
  const size = Number(node.getAttribute("aria-setsize"));
  if (position > 0 && size > 0) {
    if (position === 1) container.scrollTop = 0;
    else if (position === size) container.scrollTop = container.scrollHeight;
    return;
  }

  const options = container.querySelectorAll('[role="option"]');
  if (options[0] === node) container.scrollTop = 0;
  else if (options[options.length - 1] === node) container.scrollTop = container.scrollHeight;
}
