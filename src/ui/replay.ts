/** Starts the CSS animation of an element's "active" class from the beginning. */
export function replay(node: Element): void {
  node.classList.remove('active');
  void node.getBoundingClientRect(); // Makes the browser notice that the class was gone.
  node.classList.add('active');
}
