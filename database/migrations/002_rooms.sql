-- SPACE - Migration 002: Room records
-- Hidden room records remain available to historical reservations and schedules.

CREATE TABLE rooms (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    room_no     VARCHAR(12)  NULL COMMENT 'System tracing number, e.g. RM-0001 (never changes)',
    code        VARCHAR(20)  NOT NULL COMMENT 'Short label shown on schedules, e.g. RM-201',
    name        VARCHAR(100) NOT NULL,
    building    VARCHAR(100) NULL,
    floor       TINYINT      NULL COMMENT '0 = ground floor, 1 = 1st floor, ...',
    capacity    SMALLINT UNSIGNED NULL,
    room_type   ENUM('CLASSROOM','LABORATORY') NOT NULL DEFAULT 'CLASSROOM',
    is_active   TINYINT(1) NOT NULL DEFAULT 1,
    notes       VARCHAR(255) NULL COMMENT 'Amenities, e.g. projector, aircon',
    deleted_at  DATETIME NULL COMMENT 'Set = hidden (soft delete)',
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_rooms_code (code),
    UNIQUE KEY uq_rooms_room_no (room_no)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- One room can have many photos (from the data-gathering task).
CREATE TABLE room_photos (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    room_id     INT UNSIGNED NOT NULL,
    file_path   VARCHAR(255) NOT NULL COMMENT 'Relative path under public/uploads/rooms/',
    caption     VARCHAR(150) NULL,
    sort_order  TINYINT UNSIGNED NOT NULL DEFAULT 0,
    uploaded_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_room_photos_room (room_id),
    CONSTRAINT fk_room_photos_room FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
