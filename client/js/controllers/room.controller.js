import RoomView from '../views/RoomView.js';
import * as model from '../model.js';

const root = document.querySelector('#room-detail');
if (root) {
  const view = new RoomView(root);
  try {
    await model.loadRooms();
    view.render(model.findRoom(new URLSearchParams(location.search).get('id')));
  } catch (error) {
    view.renderError(error.message);
  }
}
