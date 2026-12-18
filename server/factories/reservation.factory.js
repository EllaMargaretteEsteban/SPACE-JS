export function createReservationRecord(input, userId) {
  return {
    roomId: Number(input.room_id),
    type: input.type,
    date: input.date,
    startTime: input.start_time,
    endTime: input.end_time,
    purpose: input.purpose.trim(),
    requestedBy: Number(userId),
    status: 'PENDING',
  };
}
