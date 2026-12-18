import View from './View.js';
import { siteUrl } from '../site.js';

export default class RoomsView extends View {
  render(rooms) {
    super.render(rooms);
    return this.update(rooms);
  }

  keyForItem(room) {
    return room.id;
  }

  renderItem() {
    const link = document.createElement('a');
    link.className = 'room-card';
    link.innerHTML = '<span class="room-code"></span><h3></h3><p></p><div class="room-meta"><span class="pill"></span><span class="pill"></span></div>';
    return link;
  }

  updateItem(link, room) {
    link.href = siteUrl(`app/room.html?id=${encodeURIComponent(room.id)}`);
    link.querySelector('.room-code').textContent = room.code;
    link.querySelector('h3').textContent = room.name;
    link.querySelector('p').textContent = `${room.building} · Floor ${room.floor}`;
    link.querySelectorAll('.pill')[0].textContent = `${room.capacity} seats`;
    link.querySelectorAll('.pill')[1].textContent = room.room_type.toLowerCase();
  }

  addHandlerSearch(handler) {
    document.querySelector('#room-search')?.addEventListener('input', (event) => handler(event.target.value));
  }
}
