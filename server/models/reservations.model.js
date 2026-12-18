import db from '../db.js';
import HttpError from '../utils/HttpError.js';
import { createReservationRecord } from '../factories/reservation.factory.js';
import { transitionReservation } from '../services/reservationState.service.js';

const fields = `id, room_id, type, DATE_FORMAT(reservation_date, '%Y-%m-%d') AS date,
  TIME_FORMAT(start_time, '%H:%i') AS start_time, TIME_FORMAT(end_time, '%H:%i') AS end_time,
  requested_by, purpose, status, created_at`;

export async function list(userId, isAdmin = false) {
  const [rows] = isAdmin
    ? await db.execute(`SELECT ${fields} FROM reservations ORDER BY reservation_date DESC, start_time`)
    : await db.execute(`SELECT ${fields} FROM reservations WHERE requested_by = ? ORDER BY reservation_date DESC, start_time`, [userId]);
  return rows;
}

export async function find(id) {
  const [rows] = await db.execute(`SELECT ${fields} FROM reservations WHERE id = ?`, [id]);
  if (!rows.length) throw new HttpError(404, 'Reservation not found.', 'NOT_FOUND');
  return rows[0];
}

export async function create(input, userId) {
  const record = createReservationRecord(input, userId);
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    const [roomRows] = await connection.execute('SELECT id FROM rooms WHERE id = ? AND deleted_at IS NULL AND is_active = 1 FOR UPDATE', [input.room_id]);
    if (!roomRows.length) throw new HttpError(404, 'That room could not be found.', 'NOT_FOUND');
    const [conflicts] = await connection.execute(
      `SELECT id, start_time, end_time, status FROM reservations
       WHERE room_id = ? AND reservation_date = ? AND status IN ('PENDING','APPROVED')
       AND start_time < ? AND end_time > ? FOR UPDATE`,
      [record.roomId, record.date, record.endTime, record.startTime],
    );
    if (conflicts.length) throw new HttpError(409, 'The room is already requested for part of that time.', 'BOOKING_CONFLICT', { conflicts });
    const [result] = await connection.execute(
      `INSERT INTO reservations (room_id, type, reservation_date, start_time, end_time, requested_by, purpose)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [record.roomId, record.type, record.date, record.startTime, record.endTime, record.requestedBy, record.purpose],
    );
    await connection.commit();
    return find(result.insertId);
  } catch (error) {
    await connection.rollback();
    if (error.code === 'ER_DUP_ENTRY') throw new HttpError(409, 'The room is already booked for that time.', 'BOOKING_CONFLICT');
    throw error;
  } finally {
    connection.release();
  }
}

export async function update(id, changes) {
  if (typeof changes.purpose !== 'string' || !changes.purpose.trim()) {
    throw new HttpError(400, 'Provide a purpose to update.', 'VALIDATION_FAILED', { purpose: ['This field is required.'] });
  }
  const [result] = await db.execute('UPDATE reservations SET purpose = ? WHERE id = ? AND status = \'PENDING\'', [changes.purpose.trim(), id]);
  if (!result.affectedRows) {
    const item = await find(id);
    if (item.status !== 'PENDING') throw new HttpError(409, 'Only a pending reservation can be edited.', 'NOT_ACTIVE');
  }
  return find(id);
}

export async function remove(id, userId) {
  const item = await find(id);
  transitionReservation(item.status, 'CANCELLED');
  const [result] = await db.execute(
    `UPDATE reservations SET status = 'CANCELLED', cancelled_by = ?, cancel_reason = 'Cancelled by requester'
     WHERE id = ? AND status IN ('PENDING','APPROVED')`,
    [userId, id],
  );
  if (!result.affectedRows) {
    const item = await find(id);
    if (item.status === 'CANCELLED') return;
    throw new HttpError(409, 'This reservation cannot be cancelled.', 'NOT_ACTIVE');
  }
}
