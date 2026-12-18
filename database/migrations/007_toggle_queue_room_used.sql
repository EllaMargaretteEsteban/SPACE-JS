-- SPACE - Migration 007: Queue toggles and room-use tracking
-- Tracks released classes, queue promotion, and the room used for attendance.

ALTER TABLE reservation_queue
    MODIFY type ENUM('MAKEUP','SPECIAL','DEFENSE','REVIEW','ORG','CLASS') NOT NULL
        COMMENT 'CLASS = a class owner waiting to turn their class back on',
    ADD COLUMN meeting_slot_id INT UNSIGNED NULL AFTER section_id,
    ADD KEY idx_queue_meeting_slot (meeting_slot_id, queue_date, status),
    ADD CONSTRAINT fk_queue_meeting_slot FOREIGN KEY (meeting_slot_id) REFERENCES meeting_slots(id) ON DELETE CASCADE;

ALTER TABLE slot_changes
    ADD COLUMN new_room_other VARCHAR(100) NULL COMMENT 'MOVED to a place outside the room list ("Others…")' AFTER new_room_id,
    ADD COLUMN attendance_session_id INT UNSIGNED NULL COMMENT 'Set when the change came from the attendance "room used"' AFTER reason,
    ADD CONSTRAINT fk_slot_changes_session FOREIGN KEY (attendance_session_id) REFERENCES attendance_sessions(id) ON DELETE CASCADE;
