import View from './View.js';

export default class AuthView extends View {
  constructor(form) {
    super(form);
    this.form = form;
    this.message = document.querySelector('#form-message');
  }

  addHandlerSubmit(handler) {
    this.form.addEventListener('submit', handler);
  }

  renderError(message) {
    this.message.className = 'alert alert-danger';
    this.message.textContent = message;
    return this;
  }

  renderSuccess(message) {
    this.message.className = 'alert alert-success';
    this.message.textContent = message;
    return this;
  }
}
