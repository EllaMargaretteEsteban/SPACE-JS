import View from './View.js';
import { siteUrl } from '../site.js';

export default class RoomView extends View {
  render(room) {
    super.render(room);
    const article = document.createElement('article');
    article.className = 'room-detail-card';
    article.innerHTML = '<p class="eyebrow"></p><h1></h1><p class="lead"></p><div class="detail-stats"><div class="stat"><strong></strong><span>Capacity</span></div><div class="stat"><strong></strong><span>Room type</span></div><div class="stat"><strong></strong><span>Floor</span></div></div><p class="muted"></p><a class="btn btn-primary">Request this room</a>';
    article.querySelector('.eyebrow').textContent = room.code;
    article.querySelector('h1').textContent = room.name;
    article.querySelector('.lead').textContent = room.building;
    article.querySelectorAll('.stat strong')[0].textContent = `${room.capacity} seats`;
    article.querySelectorAll('.stat strong')[1].textContent = room.room_type.toLowerCase();
    article.querySelectorAll('.stat strong')[2].textContent = String(room.floor);
    article.querySelector('.muted').textContent = room.notes;
    article.querySelector('.btn').href = siteUrl(`app/reservation.html?room=${encodeURIComponent(room.id)}`);
    this.root.replaceChildren(article);
    return this;
  }
}
