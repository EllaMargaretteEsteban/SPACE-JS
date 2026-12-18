const state = { user: null, rooms: [], reservations: [], petitions: [] };
import api from './api.js';

export function getState() {
  return structuredClone(state);
}

export function setUser(user) {
  state.user = user ? { ...user } : null;
}

export async function loadRooms() {
  state.rooms = await api.get('/rooms');
  return getState().rooms;
}

export async function loadReservations() {
  state.reservations = await api.get('/reservations');
  return getState().reservations;
}

export function findRoom(id) {
  const room = state.rooms.find((item) => Number(item.id) === Number(id));
  if (!room) throw new Error('That room could not be found.');
  return { ...room };
}

export async function addReservation(reservation) {
  if (!reservation || !reservation.room_id || !reservation.date || !reservation.start_time || !reservation.end_time) {
    throw new Error('Reservation details are incomplete.');
  }
  const saved = await api.post('/reservations', reservation);
  state.reservations.push(saved);
  return { ...saved };
}

export function saveState(storage = sessionStorage) {
  storage.setItem('space-state', JSON.stringify(state));
}

export function loadState(storage = sessionStorage) {
  const saved = storage.getItem('space-state');
  if (!saved) return getState();
  const restored = JSON.parse(saved);
  state.user = restored.user ?? null;
  state.rooms = Array.isArray(restored.rooms) ? restored.rooms : [];
  state.reservations = Array.isArray(restored.reservations) ? restored.reservations : [];
  state.petitions = Array.isArray(restored.petitions) ? restored.petitions : [];
  return getState();
}
