import * as model from '../model.js';
import ReservationFormView from '../views/ReservationFormView.js';
import ReservationListView from '../views/ReservationListView.js';
import { hasSlotConflict } from '../logic.js';

const page = document.querySelector('main');
const form = page?.querySelector('#reservation-form');
if (form) {
  const view = new ReservationFormView(page);
  const reservationList = new ReservationListView(page.querySelector('#reservation-list'));
  try {
    view.render(await model.loadRooms());
    const requestedRoom = new URLSearchParams(location.search).get('room');
    if (requestedRoom) form.elements.room_id.value = requestedRoom;
  } catch (error) {
    view.renderError(error.message);
  }

  try {
    reservationList.render(await model.loadReservations());
  } catch {
    reservationList.renderError('Sign in to see your saved reservations.');
  }

  const controlAddReservation = async (event) => {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(form));
    try {
      if (values.end_time <= values.start_time) throw new Error('End time must be later than start time.');
      if (!form.checkValidity()) {
        form.classList.add('was-validated');
        form.querySelector(':invalid')?.focus();
        return;
      }
      const slots = model.getState().reservations.map((item) => ({
        room_id: item.room_id,
        day: item.date,
        start_time: item.start_time,
        end_time: item.end_time,
      }));
      const requestedSlot = { room_id: values.room_id, day: values.date, start_time: values.start_time, end_time: values.end_time };
      if (hasSlotConflict(requestedSlot, slots)) throw new Error('You already have a request for that room and time.');
      await model.addReservation({ ...values, room_id: Number(values.room_id) });
      view.renderSuccess('Your reservation request was submitted.');
      reservationList.update(model.getState().reservations);
      form.reset();
      form.classList.remove('was-validated');
    } catch (error) {
      view.renderError(error.message);
      form.classList.add('was-validated');
    }
  };

  view.addHandlerSubmit(controlAddReservation);
}
