const MARGIN = 4;

/**
 * Scrolls the nearest scroll area just far enough to show `node`.
 *
 * `scrollIntoView` honors the viewport's scroll padding, which left a wide gap
 * at one edge. The first row of a section also reveals the label above it, and
 * the ends of the list scroll flush.
 */
export function revealItem(node: HTMLElement): void {
  const viewport = node.closest<HTMLElement>('[data-slot="scroll-area-viewport"]');
  if (viewport == null) {
    node.scrollIntoView({ block: "nearest" });
    return;
  }
  const box = viewport.getBoundingClientRect();
  const rect = node.getBoundingClientRect();
  const label = node.previousElementSibling;
  const labelHeight =
    label instanceof HTMLElement && label.getAttribute("aria-hidden") === "true"
      ? label.getBoundingClientRect().height
      : 0;
  const top = rect.top - labelHeight - MARGIN;
  const bottom = rect.bottom + MARGIN;
  if (top < box.top) viewport.scrollTop += top - box.top;
  else if (bottom > box.bottom) viewport.scrollTop += bottom - box.bottom;

  const options = viewport.querySelectorAll('[role="option"]');
  if (options[0] === node) viewport.scrollTop = 0;
  else if (options[options.length - 1] === node) viewport.scrollTop = viewport.scrollHeight;
}
