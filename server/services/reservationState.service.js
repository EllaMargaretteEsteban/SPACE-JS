import HttpError from '../utils/HttpError.js';

const allowedTransitions = {
  PENDING: ['APPROVED', 'REJECTED', 'CANCELLED'],
  APPROVED: ['COMPLETED', 'CANCELLED', 'OVERWRITTEN'],
  REJECTED: [],
  COMPLETED: [],
  CANCELLED: [],
  OVERWRITTEN: [],
};

export function transitionReservation(currentStatus, nextStatus) {
  if (!allowedTransitions[currentStatus]?.includes(nextStatus)) {
    throw new HttpError(409, `Reservation cannot move from ${currentStatus} to ${nextStatus}.`, 'INVALID_STATUS_CHANGE');
  }
  return nextStatus;
}
