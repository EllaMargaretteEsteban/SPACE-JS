import View from './View.js';

export default class ReservationFormView extends View {
  constructor(root) {
    super(root);
    this.form = root.querySelector('#reservation-form');
    this.message = root.querySelector('#form-message');
  }

  render(rooms) {
    const select = this.form.elements.room_id;
    for (const room of rooms) {
      const option = document.createElement('option');
      option.value = room.id;
      option.textContent = `${room.code} — ${room.name}`;
      select.append(option);
    }
    return this;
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
