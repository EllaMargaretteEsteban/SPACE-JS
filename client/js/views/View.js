export default class View {
  constructor(root) {
    if (!root) throw new Error('A root element is required to create a view.');
    this.root = root;
  }

  render(data) {
    if (!data) throw new Error('View data is required.');
    this.root.replaceChildren();
    return this;
  }

  renderError(message) {
    const error = document.createElement('p');
    error.className = 'alert alert-danger';
    error.setAttribute('role', 'alert');
    error.textContent = message || 'Something went wrong. Please try again.';
    this.root.replaceChildren(error);
    return this;
  }

  renderSpinner() {
    const spinner = document.createElement('div');
    spinner.className = 'spinner-border text-success';
    spinner.setAttribute('role', 'status');
    spinner.innerHTML = '<span class="visually-hidden">Loading…</span>';
    this.root.replaceChildren(spinner);
    return this;
  }

  update(data) {
    if (!Array.isArray(data) || typeof this.renderItem !== 'function' || typeof this.keyForItem !== 'function') {
      return this.render(data);
    }
    const existing = new Map([...this.root.children].map((element) => [element.dataset.key, element]));
    const next = data.map((item) => {
      const key = String(this.keyForItem(item));
      const element = existing.get(key) ?? this.renderItem(item);
      element.dataset.key = key;
      this.updateItem(element, item);
      return element;
    });
    this.root.replaceChildren(...next);
    return this;
  }

  addHandler(eventName, handler) {
    this.root.addEventListener(eventName, handler);
  }
}
