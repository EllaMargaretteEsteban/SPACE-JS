import RoomsView from '../views/RoomsView.js';
import * as model from '../model.js';

const listRoot = document.querySelector('#room-list');
if (listRoot) {
  const view = new RoomsView(listRoot);
  const count = document.querySelector('#room-count');
  const loadRooms = async () => {
    try {
      const rooms = await model.loadRooms();
      const render = (query = '') => {
        const filtered = rooms.filter((room) => `${room.code} ${room.name} ${room.building}`.toLowerCase().includes(query.toLowerCase()));
        view.update(filtered);
        count.textContent = `${filtered.length} ${filtered.length === 1 ? 'room' : 'rooms'}`;
      };
      render();
      view.addHandlerSearch(render);
    } catch (error) {
      view.renderError(error.message);
    }
  };
  loadRooms();
}
