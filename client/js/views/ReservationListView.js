import View from './View.js';

export default class ReservationListView extends View {
  render(reservations) {
    super.render(reservations);
    if (!reservations.length) {
      const empty = document.createElement('p');
      empty.className = 'muted';
      empty.textContent = 'Your submitted requests will appear here after you sign in.';
      this.root.replaceChildren(empty);
      return this;
    }
    return this.update(reservations);
  }

  keyForItem(reservation) {
    return reservation.id;
  }

  renderItem() {
    const item = document.createElement('article');
    item.className = 'reservation-row';
    item.innerHTML = '<div><strong></strong><p></p></div><span class="pill"></span>';
    return item;
  }

  updateItem(element, reservation) {
    element.querySelector('strong').textContent = `${reservation.date} · ${reservation.start_time}–${reservation.end_time}`;
    element.querySelector('p').textContent = reservation.purpose;
    element.querySelector('.pill').textContent = reservation.status;
  }
}
