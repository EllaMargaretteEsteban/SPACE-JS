-- SPACE combined MySQL schema. Apply incrementally with npm run migrate.

-- SPACE - Migration 001: Identity, roles, settings, and sessions
-- MySQL 8 with InnoDB and utf8mb4.

CREATE TABLE users (
    id                    INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    google_sub            VARCHAR(255) NULL COMMENT 'Google account ID ("sub" claim). NULL until first Google login.',
    email                 VARCHAR(255) NOT NULL,
    last_name             VARCHAR(100) NULL,
    first_name            VARCHAR(100) NULL,
    middle_name           VARCHAR(100) NULL,
    no_middle_name        TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '1 = user confirmed they have no middle name',
    suffix                VARCHAR(10)  NULL COMMENT 'Jr., Sr., III, ...',
    avatar_url            VARCHAR(500) NULL,
    status                ENUM('ACTIVE','DISABLED') NOT NULL DEFAULT 'ACTIVE',
    profile_completed_at  DATETIME NULL,
    last_login_at         DATETIME NULL,
    created_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_users_email (email),
    UNIQUE KEY uq_users_google_sub (google_sub),
    -- If the "no middle name" box is ticked, middle_name must be empty.
    CONSTRAINT chk_users_middle CHECK (no_middle_name = 0 OR middle_name IS NULL)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- roles: fixed list (Student, Mayor, Faculty, Batch Adviser,
-- Program Head, Admin). "code" is what the server logic checks.
-- ---------------------------------------------------------------------
CREATE TABLE roles (
    id           TINYINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code         VARCHAR(30)  NOT NULL,
    name         VARCHAR(60)  NOT NULL,
    description  VARCHAR(255) NULL,
    UNIQUE KEY uq_roles_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- user_roles: many-to-many junction table. A user can hold several
-- roles (e.g. a faculty member who is also a batch adviser).
-- Composite primary key stops the same role being assigned twice.
-- ---------------------------------------------------------------------
CREATE TABLE user_roles (
    user_id      INT UNSIGNED     NOT NULL,
    role_id      TINYINT UNSIGNED NOT NULL,
    assigned_by  INT UNSIGNED     NULL,
    assigned_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (user_id, role_id),
    KEY idx_user_roles_role (role_id),
    CONSTRAINT fk_user_roles_user     FOREIGN KEY (user_id)     REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_role     FOREIGN KEY (role_id)     REFERENCES roles(id) ON DELETE CASCADE,
    CONSTRAINT fk_user_roles_assigner FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- remember_tokens: "Remember me" uses the selector/validator pattern.
--   cookie value  = selector:validator   (validator is random, secret)
--   database row  = selector + SHA-256(validator)
-- If the database leaks, the attacker only sees hashes, not usable tokens.
-- ---------------------------------------------------------------------
CREATE TABLE remember_tokens (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id       INT UNSIGNED NOT NULL,
    selector      CHAR(24)     NOT NULL COMMENT 'Public lookup key (12 random bytes as hex)',
    token_hash    CHAR(64)     NOT NULL COMMENT 'SHA-256 of the secret validator',
    user_agent    VARCHAR(255) NULL,
    ip_address    VARCHAR(45)  NULL,
    expires_at    DATETIME     NOT NULL,
    created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_used_at  DATETIME     NULL,
    UNIQUE KEY uq_remember_selector (selector),
    KEY idx_remember_user (user_id),
    KEY idx_remember_expires (expires_at),
    CONSTRAINT fk_remember_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- settings: admin-configurable key/value pairs
-- (e.g. student_id_pattern = '^[0-9]{4}-[0-9]{4}$').
-- ---------------------------------------------------------------------
CREATE TABLE settings (
    setting_key    VARCHAR(64)  NOT NULL PRIMARY KEY,
    setting_value  TEXT         NULL,
    description    VARCHAR(255) NULL,
    updated_by     INT UNSIGNED NULL,
    updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_settings_user FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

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

-- =====================================================================
-- SPACE — Migration 003: Academic structure
-- terms -> sections -> offerings (section x subject) -> meeting_slots
-- students join via join_requests, which become enrollments.
-- 
--
-- NOTE ON CHECK CONSTRAINTS (MySQL 8.0.16+ enforces them):
-- MySQL does not allow a column that appears in a CHECK constraint to
-- also have an ON DELETE / ON UPDATE action on its foreign key. That is
-- why some foreign keys below have no "ON DELETE" clause (= RESTRICT).
-- =====================================================================

-- ---------------------------------------------------------------------
-- terms: a school year + semester. Only ONE term may be active.
-- The trick: active_marker is 1 when active and NULL otherwise.
-- A UNIQUE index allows many NULLs but only one "1".
-- ---------------------------------------------------------------------
CREATE TABLE terms (
    id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    school_year    CHAR(9)  NOT NULL COMMENT 'Format YYYY-YYYY, e.g. 2026-2027',
    semester       ENUM('FIRST','SECOND','SUMMER') NOT NULL,
    label          VARCHAR(60) NULL COMMENT 'Display text, e.g. "1st Sem 2026-2027"',
    start_date     DATE NOT NULL,
    end_date       DATE NOT NULL,
    is_active      TINYINT(1) NOT NULL DEFAULT 0,
    active_marker  TINYINT GENERATED ALWAYS AS (IF(is_active = 1, 1, NULL)) STORED,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_terms_year_sem (school_year, semester),
    UNIQUE KEY uq_terms_one_active (active_marker),
    CONSTRAINT chk_terms_dates CHECK (end_date > start_date),
    CONSTRAINT chk_terms_year  CHECK (school_year REGEXP '^[0-9]{4}-[0-9]{4}$')
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- pre_electives: the 3rd/4th-year tracks (BAN, MGD, MMD).
-- ---------------------------------------------------------------------
CREATE TABLE pre_electives (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code         VARCHAR(10)  NOT NULL,
    name         VARCHAR(100) NOT NULL,
    description  VARCHAR(255) NULL,
    is_active    TINYINT(1) NOT NULL DEFAULT 1,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_pre_electives_code (code)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- student_profiles: 1-to-1 extension of users for students.
-- student_id is UNIQUE; its format is checked by the server against the
-- admin-configurable setting "student_id_pattern".
-- ---------------------------------------------------------------------
CREATE TABLE student_profiles (
    user_id          INT UNSIGNED NOT NULL PRIMARY KEY,
    student_id       VARCHAR(30)  NOT NULL,
    year_level       TINYINT UNSIGNED NOT NULL,
    pre_elective_id  INT UNSIGNED NULL,
    student_type     ENUM('REGULAR','IRREGULAR') NOT NULL DEFAULT 'REGULAR',
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_student_profiles_sid (student_id),
    KEY idx_student_profiles_pe (pre_elective_id),
    CONSTRAINT fk_student_profiles_user FOREIGN KEY (user_id)         REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_student_profiles_pe   FOREIGN KEY (pre_elective_id) REFERENCES pre_electives(id) ON DELETE SET NULL,
    CONSTRAINT chk_student_year CHECK (year_level BETWEEN 1 AND 4)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- sections
--   1st/2nd year : IT + year + letter                -> IT1X, IT2Y
--   3rd/4th year : IT + pre-elective + year + letter -> ITBAN3X, ITMGD4Y
-- The code is assigned automatically and remains editable.
-- It must be unique within a term.
-- adviser_id = batch adviser for this section; mayor_id = class mayor.
-- ---------------------------------------------------------------------
CREATE TABLE sections (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    term_id          INT UNSIGNED NOT NULL,
    year_level       TINYINT UNSIGNED NOT NULL,
    pre_elective_id  INT UNSIGNED NULL,
    letter           CHAR(1)      NOT NULL,
    code             VARCHAR(20)  NOT NULL,
    adviser_id       INT UNSIGNED NULL,
    mayor_id         INT UNSIGNED NULL,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_sections_term_code (term_id, code),
    KEY idx_sections_adviser (adviser_id),
    KEY idx_sections_mayor (mayor_id),
    CONSTRAINT fk_sections_term    FOREIGN KEY (term_id)         REFERENCES terms(id),
    CONSTRAINT fk_sections_pe      FOREIGN KEY (pre_elective_id) REFERENCES pre_electives(id),
    CONSTRAINT fk_sections_adviser FOREIGN KEY (adviser_id)      REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_sections_mayor   FOREIGN KEY (mayor_id)        REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_sections_year   CHECK (year_level BETWEEN 1 AND 4),
    CONSTRAINT chk_sections_letter CHECK (letter REGEXP '^[A-Z]$'),
    -- 1st/2nd year sections have no pre-elective; 3rd/4th year must have one.
    CONSTRAINT chk_sections_pe CHECK (
        (year_level <= 2 AND pre_elective_id IS NULL) OR
        (year_level >= 3 AND pre_elective_id IS NOT NULL)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- subjects: the course catalog (not tied to a term).
-- ---------------------------------------------------------------------
CREATE TABLE subjects (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    code             VARCHAR(20)  NOT NULL COMMENT 'e.g. IT 101',
    title            VARCHAR(150) NOT NULL,
    units            DECIMAL(3,1) NOT NULL DEFAULT 3.0,
    lecture_hours    DECIMAL(3,1) NOT NULL DEFAULT 0,
    lab_hours        DECIMAL(3,1) NOT NULL DEFAULT 0,
    year_level       TINYINT UNSIGNED NULL,
    semester         ENUM('FIRST','SECOND','SUMMER') NULL,
    pre_elective_id  INT UNSIGNED NULL COMMENT 'Set only for track-specific subjects',
    is_active        TINYINT(1) NOT NULL DEFAULT 1,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_subjects_code (code),
    CONSTRAINT fk_subjects_pe FOREIGN KEY (pre_elective_id) REFERENCES pre_electives(id) ON DELETE SET NULL,
    CONSTRAINT chk_subjects_units CHECK (units >= 0 AND units <= 10)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- offerings: "Section X takes Subject Y this term".
-- Created by the batch adviser. teacher_id stays NULL until a faculty
-- member claims it (first claim wins — see ClaimService).
-- ---------------------------------------------------------------------
CREATE TABLE offerings (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    section_id   INT UNSIGNED NOT NULL,
    subject_id   INT UNSIGNED NOT NULL,
    teacher_id   INT UNSIGNED NULL,
    claimed_at   DATETIME NULL,
    assigned_by  INT UNSIGNED NULL COMMENT 'Adviser/admin who attached the subject to the section',
    capacity     SMALLINT UNSIGNED NULL COMMENT 'Optional cap for irregular joiners',
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_offerings_section_subject (section_id, subject_id),
    KEY idx_offerings_teacher (teacher_id),
    CONSTRAINT fk_offerings_section  FOREIGN KEY (section_id)  REFERENCES sections(id),
    CONSTRAINT fk_offerings_subject  FOREIGN KEY (subject_id)  REFERENCES subjects(id),
    CONSTRAINT fk_offerings_teacher  FOREIGN KEY (teacher_id)  REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_offerings_assigner FOREIGN KEY (assigned_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- meeting_slots: the weekly pattern of an offering
-- (e.g. Monday 08:00-10:00 in RM-201, Lecture).
-- day_of_week: 1 = Monday ... 7 = Sunday (ISO weekday numbering).
-- ---------------------------------------------------------------------
CREATE TABLE meeting_slots (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    offering_id  INT UNSIGNED NOT NULL,
    day_of_week  TINYINT UNSIGNED NOT NULL,
    start_time   TIME NOT NULL,
    end_time     TIME NOT NULL,
    room_id      INT UNSIGNED NULL,
    slot_type    ENUM('LEC','LAB') NOT NULL DEFAULT 'LEC',
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_meeting_slots_offering (offering_id),
    KEY idx_meeting_slots_room_day (room_id, day_of_week),
    CONSTRAINT fk_meeting_slots_offering FOREIGN KEY (offering_id) REFERENCES offerings(id) ON DELETE CASCADE,
    CONSTRAINT fk_meeting_slots_room     FOREIGN KEY (room_id)     REFERENCES rooms(id) ON DELETE SET NULL,
    CONSTRAINT chk_meeting_slots_day  CHECK (day_of_week BETWEEN 1 AND 7),
    CONSTRAINT chk_meeting_slots_time CHECK (end_time > start_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- join_requests
--   REGULAR   -> student asks to join a whole section   (section_id set)
--   IRREGULAR -> student asks to join one offering      (offering_id set)
-- The CHECK makes sure exactly the right column is filled.
-- ---------------------------------------------------------------------
CREATE TABLE join_requests (
    id             INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    student_id     INT UNSIGNED NOT NULL,
    request_type   ENUM('REGULAR','IRREGULAR') NOT NULL,
    section_id     INT UNSIGNED NULL,
    offering_id    INT UNSIGNED NULL,
    status         ENUM('PENDING','CONFIRMED','REJECTED','CANCELLED') NOT NULL DEFAULT 'PENDING',
    message        VARCHAR(255) NULL COMMENT 'Optional note from the student',
    decided_by     INT UNSIGNED NULL,
    decided_at     DATETIME NULL,
    decision_note  VARCHAR(255) NULL,
    created_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_join_requests_student (student_id, status),
    KEY idx_join_requests_section (section_id, status),
    KEY idx_join_requests_offering (offering_id, status),
    CONSTRAINT fk_join_requests_student  FOREIGN KEY (student_id)  REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_join_requests_section  FOREIGN KEY (section_id)  REFERENCES sections(id),
    CONSTRAINT fk_join_requests_offering FOREIGN KEY (offering_id) REFERENCES offerings(id),
    CONSTRAINT fk_join_requests_decider  FOREIGN KEY (decided_by)  REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT chk_join_requests_target CHECK (
        (request_type = 'REGULAR'   AND section_id  IS NOT NULL AND offering_id IS NULL) OR
        (request_type = 'IRREGULAR' AND offering_id IS NOT NULL AND section_id  IS NULL)
    )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- enrollments: student <-> offering (the actual class list).
-- A confirmed REGULAR request creates one enrollment per offering of
-- the section. Removal is a soft delete (status = REMOVED) so the
-- history and attendance stay intact.
-- ---------------------------------------------------------------------
CREATE TABLE enrollments (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    student_id       INT UNSIGNED NOT NULL,
    offering_id      INT UNSIGNED NOT NULL,
    join_request_id  INT UNSIGNED NULL,
    status           ENUM('ACTIVE','REMOVED') NOT NULL DEFAULT 'ACTIVE',
    enrolled_by      INT UNSIGNED NULL COMMENT 'Who confirmed the join',
    enrolled_at      DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    removed_by       INT UNSIGNED NULL,
    removed_at       DATETIME NULL,
    removal_reason   VARCHAR(255) NULL,
    UNIQUE KEY uq_enrollments_student_offering (student_id, offering_id),
    KEY idx_enrollments_offering (offering_id, status),
    CONSTRAINT fk_enrollments_student  FOREIGN KEY (student_id)      REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_enrollments_offering FOREIGN KEY (offering_id)     REFERENCES offerings(id),
    CONSTRAINT fk_enrollments_request  FOREIGN KEY (join_request_id) REFERENCES join_requests(id) ON DELETE SET NULL,
    CONSTRAINT fk_enrollments_enroller FOREIGN KEY (enrolled_by)     REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_enrollments_remover  FOREIGN KEY (removed_by)      REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- SPACE - Migration 004: Attendance sessions and audit records

CREATE TABLE attendance_sessions (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    offering_id      INT UNSIGNED NOT NULL,
    meeting_slot_id  INT UNSIGNED NULL,
    session_date     DATE NOT NULL,
    start_time       TIME NOT NULL,
    end_time         TIME NULL,
    topic            VARCHAR(255) NULL,
    status           ENUM('OPEN','CLOSED') NOT NULL DEFAULT 'OPEN',
    created_by       INT UNSIGNED NULL,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_attendance_sessions (offering_id, session_date, start_time),
    CONSTRAINT fk_att_sessions_offering FOREIGN KEY (offering_id)     REFERENCES offerings(id),
    CONSTRAINT fk_att_sessions_slot     FOREIGN KEY (meeting_slot_id) REFERENCES meeting_slots(id) ON DELETE SET NULL,
    CONSTRAINT fk_att_sessions_creator  FOREIGN KEY (created_by)      REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- attendance_records: one row per student per session.
-- ---------------------------------------------------------------------
CREATE TABLE attendance_records (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    session_id  INT UNSIGNED NOT NULL,
    student_id  INT UNSIGNED NOT NULL,
    status      ENUM('PRESENT','ABSENT','LATE','EXCUSED') NOT NULL DEFAULT 'PRESENT',
    remarks     VARCHAR(255) NULL,
    marked_by   INT UNSIGNED NULL,
    marked_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_attendance_records (session_id, student_id),
    KEY idx_attendance_records_student (student_id),
    CONSTRAINT fk_att_records_session FOREIGN KEY (session_id) REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    CONSTRAINT fk_att_records_student FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_att_records_marker  FOREIGN KEY (marked_by)  REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- audit_logs: append-only history of important actions
-- (joins, confirms, removals, claims, releases, overwrites, approvals).
-- details holds a JSON snapshot (before/after values, reasons).
-- ---------------------------------------------------------------------
CREATE TABLE audit_logs (
    id           BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    actor_id     INT UNSIGNED NULL,
    action       VARCHAR(50)  NOT NULL COMMENT 'e.g. join.confirm, offering.claim',
    entity_type  VARCHAR(50)  NOT NULL COMMENT 'e.g. join_request, offering',
    entity_id    INT UNSIGNED NULL,
    details      JSON NULL,
    ip_address   VARCHAR(45)  NULL,
    user_agent   VARCHAR(255) NULL,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_audit_entity (entity_type, entity_id),
    KEY idx_audit_actor (actor_id),
    KEY idx_audit_action (action),
    KEY idx_audit_created (created_at),
    CONSTRAINT fk_audit_actor FOREIGN KEY (actor_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- SPACE - Migration 005: Scheduling engine
-- Time slots use 15-minute increments within the configured academic day.
-- A released slot or reservation update keeps its audit history.

CREATE TABLE slot_releases (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    meeting_slot_id  INT UNSIGNED NOT NULL,
    release_date     DATE NOT NULL,
    reason           VARCHAR(255) NULL COMMENT 'Never shown to students',
    released_by      INT UNSIGNED NULL,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_slot_releases (meeting_slot_id, release_date),
    KEY idx_slot_releases_date (release_date),
    CONSTRAINT fk_slot_releases_slot FOREIGN KEY (meeting_slot_id) REFERENCES meeting_slots(id) ON DELETE CASCADE,
    CONSTRAINT fk_slot_releases_user FOREIGN KEY (released_by)     REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- slot_changes ( "overwrites"): a change to ONE date of a
-- class, made by its teacher:
--   MOVED  -> held in another room and/or at another time that day
--   ONLINE -> held online (Google Meet link); the room is free for others
-- ---------------------------------------------------------------------
CREATE TABLE slot_changes (
    id               INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    meeting_slot_id  INT UNSIGNED NOT NULL,
    change_date      DATE NOT NULL,
    change_type      ENUM('MOVED','ONLINE') NOT NULL,
    new_room_id      INT UNSIGNED NULL COMMENT 'MOVED only',
    new_start_time   TIME NULL COMMENT 'MOVED only; NULL = same time',
    new_end_time     TIME NULL,
    meet_link        VARCHAR(255) NULL COMMENT 'ONLINE only, e.g. https://meet.google.com/abc-defg-hij',
    reason           VARCHAR(255) NULL,
    created_by       INT UNSIGNED NULL,
    created_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_slot_changes (meeting_slot_id, change_date),
    KEY idx_slot_changes_room_date (new_room_id, change_date),
    CONSTRAINT fk_slot_changes_slot    FOREIGN KEY (meeting_slot_id) REFERENCES meeting_slots(id) ON DELETE CASCADE,
    CONSTRAINT fk_slot_changes_room    FOREIGN KEY (new_room_id)     REFERENCES rooms(id),
    CONSTRAINT fk_slot_changes_creator FOREIGN KEY (created_by)      REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- reservations: one-time room bookings.
--   type    -> its own rules (Strategy: App\Patterns\Strategy\ReservationType\*)
--   status  -> State pattern (App\Patterns\State\Reservation\*):
--              PENDING -> APPROVED | REJECTED ; APPROVED -> COMPLETED ;
--              PENDING/APPROVED -> CANCELLED | OVERWRITTEN
--   source  -> DIRECT ("Reserved · name") or QUEUE / OVERWRITE ("Scheduled · name")
-- active_slot is filled only while APPROVED, so the UNIQUE key stops two
-- approved bookings with the same room/date/start (§4.10, last line of
-- defence). Real overlaps (incl. PENDING ones) are checked inside a
-- transaction that locks the room row (reservation service).
-- ---------------------------------------------------------------------
CREATE TABLE reservations (
    id                INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    room_id           INT UNSIGNED NOT NULL,
    type              ENUM('MAKEUP','SPECIAL','DEFENSE','REVIEW','ORG') NOT NULL,
    reservation_date  DATE NOT NULL,
    start_time        TIME NOT NULL,
    end_time          TIME NOT NULL,
    requested_by      INT UNSIGNED NOT NULL,
    purpose           VARCHAR(255) NOT NULL,
    offering_id       INT UNSIGNED NULL COMMENT 'Class-related types (make-up, special class)',
    section_id        INT UNSIGNED NULL COMMENT 'Section involved',
    source            ENUM('DIRECT','QUEUE','OVERWRITE') NOT NULL DEFAULT 'DIRECT',
    on_overwrite_id   INT UNSIGNED NULL COMMENT 'A new request made on an overwritten slot (§4.9)',
    status            ENUM('PENDING','APPROVED','REJECTED','COMPLETED','CANCELLED','OVERWRITTEN') NOT NULL DEFAULT 'PENDING',
    decided_by        INT UNSIGNED NULL,
    decided_at        DATETIME NULL,
    decision_note     VARCHAR(255) NULL,
    cancelled_by      INT UNSIGNED NULL,
    cancel_reason     VARCHAR(255) NULL,
    created_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at        DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    active_slot       VARCHAR(40) AS (
                        IF(status = 'APPROVED',
                           CONCAT(room_id, '|', reservation_date, '|', start_time), NULL)
                      ) STORED,
    UNIQUE KEY uq_reservations_active_slot (active_slot),
    KEY idx_reservations_room_date (room_id, reservation_date),
    KEY idx_reservations_requester (requested_by),
    KEY idx_reservations_status (status),
    CONSTRAINT chk_reservations_time CHECK (end_time > start_time),
    CONSTRAINT fk_reservations_room      FOREIGN KEY (room_id)      REFERENCES rooms(id),
    CONSTRAINT fk_reservations_user      FOREIGN KEY (requested_by) REFERENCES users(id),
    CONSTRAINT fk_reservations_offering  FOREIGN KEY (offering_id)  REFERENCES offerings(id) ON DELETE SET NULL,
    CONSTRAINT fk_reservations_section   FOREIGN KEY (section_id)   REFERENCES sections(id) ON DELETE SET NULL,
    CONSTRAINT fk_reservations_decider   FOREIGN KEY (decided_by)   REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_reservations_canceller FOREIGN KEY (cancelled_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- overwrites: a teacher takes a slot that someone else holds (§4.9).
-- target   RESERVATION (a booking) or CLASS (one date of a meeting slot)
-- source   MANUAL (overwrite button) or ATTENDANCE (the "room used" of an
--          attendance session belonged to someone else at that time)
-- reserved_by  = who held the slot originally (stays visible)
-- scheduled_by = who took it
-- Undo (audit history) is allowed
-- only to scheduled_by or reserved_by — never the Program Head.
-- previous_overwrite_id links the chain (original -> A -> B ...).
-- ---------------------------------------------------------------------
CREATE TABLE overwrites (
    id                      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    target_type             ENUM('RESERVATION','CLASS') NOT NULL,
    source                  ENUM('MANUAL','ATTENDANCE') NOT NULL DEFAULT 'MANUAL',
    reservation_id          INT UNSIGNED NULL COMMENT 'Target booking (RESERVATION)',
    meeting_slot_id         INT UNSIGNED NULL COMMENT 'Target class (CLASS)',
    overwrite_date          DATE NOT NULL,
    room_id                 INT UNSIGNED NOT NULL,
    start_time              TIME NOT NULL,
    end_time                TIME NOT NULL,
    reserved_by             INT UNSIGNED NULL COMMENT 'Reserved · name (original holder)',
    scheduled_by            INT UNSIGNED NOT NULL COMMENT 'Scheduled · name (who took it)',
    new_reservation_id      INT UNSIGNED NULL COMMENT 'Booking created for scheduled_by (MANUAL)',
    attendance_session_id   INT UNSIGNED NULL COMMENT 'Session whose room used caused it (ATTENDANCE)',
    previous_overwrite_id   INT UNSIGNED NULL COMMENT 'Chain link',
    reason                  VARCHAR(255) NOT NULL,
    status                  ENUM('ACTIVE','UNDONE') NOT NULL DEFAULT 'ACTIVE',
    undone_by               INT UNSIGNED NULL,
    undone_at               DATETIME NULL,
    undo_note               VARCHAR(255) NULL,
    created_at              DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_overwrites_slot_date (meeting_slot_id, overwrite_date),
    KEY idx_overwrites_room_date (room_id, overwrite_date),
    KEY idx_overwrites_status (status),
    CONSTRAINT fk_overwrites_reservation FOREIGN KEY (reservation_id)        REFERENCES reservations(id) ON DELETE CASCADE,
    CONSTRAINT fk_overwrites_slot        FOREIGN KEY (meeting_slot_id)       REFERENCES meeting_slots(id) ON DELETE CASCADE,
    CONSTRAINT fk_overwrites_room        FOREIGN KEY (room_id)               REFERENCES rooms(id),
    CONSTRAINT fk_overwrites_reserved    FOREIGN KEY (reserved_by)           REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_overwrites_scheduled   FOREIGN KEY (scheduled_by)          REFERENCES users(id),
    CONSTRAINT fk_overwrites_new_res     FOREIGN KEY (new_reservation_id)    REFERENCES reservations(id) ON DELETE SET NULL,
    CONSTRAINT fk_overwrites_session     FOREIGN KEY (attendance_session_id) REFERENCES attendance_sessions(id) ON DELETE CASCADE,
    CONSTRAINT fk_overwrites_previous    FOREIGN KEY (previous_overwrite_id) REFERENCES overwrites(id) ON DELETE SET NULL,
    CONSTRAINT fk_overwrites_undone_by   FOREIGN KEY (undone_by)             REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE reservations
    ADD CONSTRAINT fk_reservations_on_overwrite FOREIGN KEY (on_overwrite_id) REFERENCES overwrites(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------
-- reservation_queue: waiting for a taken room/time (§4.8). When the slot
-- frees up (cancelled / released / online / overwrite undone), the FIRST
-- waiting user is promoted: a booking is made for them (source QUEUE,
-- "Scheduled · name") and their row becomes SCHEDULED.
-- ---------------------------------------------------------------------
CREATE TABLE reservation_queue (
    id                       INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    room_id                  INT UNSIGNED NOT NULL,
    queue_date               DATE NOT NULL,
    start_time               TIME NOT NULL,
    end_time                 TIME NOT NULL,
    user_id                  INT UNSIGNED NOT NULL,
    type                     ENUM('MAKEUP','SPECIAL','DEFENSE','REVIEW','ORG') NOT NULL,
    purpose                  VARCHAR(255) NOT NULL,
    offering_id              INT UNSIGNED NULL,
    section_id               INT UNSIGNED NULL,
    status                   ENUM('WAITING','SCHEDULED','CANCELLED','EXPIRED') NOT NULL DEFAULT 'WAITING',
    scheduled_reservation_id INT UNSIGNED NULL COMMENT 'The booking made when promoted',
    created_at               DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) COMMENT 'Queue order (ms precision)',
    updated_at               DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_queue_slot (room_id, queue_date, status),
    CONSTRAINT fk_queue_room        FOREIGN KEY (room_id)                  REFERENCES rooms(id),
    CONSTRAINT fk_queue_user        FOREIGN KEY (user_id)                  REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_queue_offering    FOREIGN KEY (offering_id)              REFERENCES offerings(id) ON DELETE SET NULL,
    CONSTRAINT fk_queue_section     FOREIGN KEY (section_id)               REFERENCES sections(id) ON DELETE SET NULL,
    CONSTRAINT fk_queue_reservation FOREIGN KEY (scheduled_reservation_id) REFERENCES reservations(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- slot_locks: "[Name] is claiming this room…" (§4.10). One row per key
-- (room + date, or offering). Expires by itself after slot_lock_seconds
-- so an abandoned attempt never blocks a slot.
-- ---------------------------------------------------------------------
CREATE TABLE slot_locks (
    lock_key    VARCHAR(64) NOT NULL PRIMARY KEY COMMENT 'room:3:2026-12-07 or offering:5',
    action      ENUM('RESERVE','OVERWRITE','QUEUE','CLAIM') NOT NULL,
    locked_by   INT UNSIGNED NOT NULL,
    expires_at  DATETIME NOT NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_slot_locks_expiry (expires_at),
    CONSTRAINT fk_slot_locks_user FOREIGN KEY (locked_by) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- blocked_dates: no classes or bookings (§4.6).
-- HOLIDAY from Nager.Date (source NAGER) or added by the admin (Eid'l
-- Fitr/Adha, local holidays). SUSPENSION = class suspension: bookings that
-- day are cancelled and their holders notified. room_id NULL = all rooms;
-- start_time set = from that time on (e.g. afternoon suspension).
-- ---------------------------------------------------------------------
CREATE TABLE blocked_dates (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    blocked_date  DATE NOT NULL,
    type          ENUM('HOLIDAY','SUSPENSION','ADMIN') NOT NULL DEFAULT 'ADMIN',
    source        ENUM('NAGER','MANUAL') NOT NULL DEFAULT 'MANUAL',
    name          VARCHAR(150) NOT NULL,
    note          VARCHAR(255) NULL,
    room_id       INT UNSIGNED NULL COMMENT 'NULL = all rooms',
    start_time    TIME NULL COMMENT 'NULL = whole day',
    created_by    INT UNSIGNED NULL,
    deleted_at    DATETIME NULL COMMENT 'Set = hidden (soft delete)',
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_blocked_dates (blocked_date, source, name),
    KEY idx_blocked_dates (blocked_date),
    CONSTRAINT fk_blocked_room FOREIGN KEY (room_id)    REFERENCES rooms(id),
    CONSTRAINT fk_blocked_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- Petitions / summer classes (§4.12): demand only, not enrollment.
-- Status (State pattern): OPEN -> THRESHOLD_REACHED -> OPENED ->
--   FACULTY_ASSIGNED -> SCHEDULED -> CLOSED ; open states -> CANCELLED
-- ---------------------------------------------------------------------
CREATE TABLE petitions (
    id                 INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    term_id            INT UNSIGNED NOT NULL,
    subject_id         INT UNSIGNED NOT NULL,
    kind               ENUM('SUMMER','REGULAR') NOT NULL DEFAULT 'SUMMER',
    status             ENUM('OPEN','THRESHOLD_REACHED','OPENED','FACULTY_ASSIGNED','SCHEDULED','CLOSED','CANCELLED') NOT NULL DEFAULT 'OPEN',
    min_required       SMALLINT UNSIGNED NOT NULL,
    created_by         INT UNSIGNED NOT NULL,
    claimed_by         INT UNSIGNED NULL COMMENT 'Teacher who claimed the opened class',
    claim_confirmed_by INT UNSIGNED NULL COMMENT 'Program Head who confirmed the claim',
    offering_id        INT UNSIGNED NULL COMMENT 'Set when the class is scheduled',
    status_note        VARCHAR(255) NULL,
    created_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at         DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_petitions_term_status (term_id, status),
    CONSTRAINT fk_petitions_term     FOREIGN KEY (term_id)            REFERENCES terms(id),
    CONSTRAINT fk_petitions_subject  FOREIGN KEY (subject_id)         REFERENCES subjects(id),
    CONSTRAINT fk_petitions_creator  FOREIGN KEY (created_by)         REFERENCES users(id),
    CONSTRAINT fk_petitions_claimer  FOREIGN KEY (claimed_by)         REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_petitions_confirm  FOREIGN KEY (claim_confirmed_by) REFERENCES users(id) ON DELETE SET NULL,
    CONSTRAINT fk_petitions_offering FOREIGN KEY (offering_id)        REFERENCES offerings(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE petition_signatures (
    id           INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    petition_id  INT UNSIGNED NOT NULL,
    student_id   INT UNSIGNED NOT NULL,
    note         VARCHAR(255) NULL,
    created_at   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_petition_signatures (petition_id, student_id),
    CONSTRAINT fk_signatures_petition FOREIGN KEY (petition_id) REFERENCES petitions(id) ON DELETE CASCADE,
    CONSTRAINT fk_signatures_student  FOREIGN KEY (student_id)  REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Days/times a petitioner can attend (15-minute grid), used by clustering.
CREATE TABLE petition_availability (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    signature_id  INT UNSIGNED NOT NULL,
    day_of_week   TINYINT UNSIGNED NOT NULL COMMENT '1 = Monday ... 7 = Sunday',
    start_time    TIME NOT NULL,
    end_time      TIME NOT NULL,
    KEY idx_availability_signature (signature_id),
    CONSTRAINT chk_availability_day  CHECK (day_of_week BETWEEN 1 AND 7),
    CONSTRAINT chk_availability_time CHECK (end_time > start_time),
    CONSTRAINT fk_availability_signature FOREIGN KEY (signature_id) REFERENCES petition_signatures(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- In-app notifications (bell) and announcements.
-- ---------------------------------------------------------------------
CREATE TABLE notifications (
    id          INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id     INT UNSIGNED NOT NULL,
    type        VARCHAR(50)  NOT NULL,
    title       VARCHAR(150) NOT NULL,
    body        VARCHAR(500) NULL,
    link        VARCHAR(255) NULL,
    read_at     DATETIME NULL,
    created_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    KEY idx_notifications_user (user_id, read_at),
    CONSTRAINT fk_notifications_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE announcements (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    title         VARCHAR(150) NOT NULL,
    body          TEXT NOT NULL,
    audience      ENUM('ALL','STUDENTS','FACULTY') NOT NULL DEFAULT 'ALL',
    created_by    INT UNSIGNED NULL,
    published_at  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    expires_at    DATETIME NULL,
    deleted_at    DATETIME NULL COMMENT 'Set = hidden (soft delete)',
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    KEY idx_announcements_published (published_at),
    CONSTRAINT fk_announcements_user FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------------------------------------------------------------------
-- API keys for the REST API (§12). Only the SHA-256 hash is stored; the
-- full key is shown once. A key acts as user_id (their roles apply),
-- limited further by scopes, e.g. ["rooms:read","reservations:write"] or ["*"].
-- ---------------------------------------------------------------------
CREATE TABLE api_keys (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    user_id       INT UNSIGNED NOT NULL,
    name          VARCHAR(100) NOT NULL,
    key_prefix    CHAR(12) NOT NULL COMMENT 'First 12 chars, shown in lists',
    key_hash      CHAR(64) NOT NULL COMMENT 'SHA-256 of the full key',
    scopes        JSON NOT NULL,
    last_used_at  DATETIME NULL,
    expires_at    DATETIME NULL,
    revoked_at    DATETIME NULL,
    created_by    INT UNSIGNED NULL,
    created_at    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY uq_api_keys_hash (key_hash),
    CONSTRAINT fk_api_keys_user    FOREIGN KEY (user_id)    REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_api_keys_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Fixed-window counters for the rate limiter (App\Middleware\RateLimitMiddleware).
CREATE TABLE rate_limits (
    bucket        VARCHAR(100) NOT NULL PRIMARY KEY COMMENT 'user:4 / key:7 / ip:127.0.0.1',
    window_start  DATETIME NOT NULL,
    hits          INT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- SPACE - Migration 006: Subject details, attendance locations, and QR fields

ALTER TABLE subjects
    ADD COLUMN subject_no   VARCHAR(12) NULL COMMENT 'System tracing number, e.g. SUBJ-0001' AFTER id,
    ADD COLUMN description  TEXT NULL AFTER title,
    ADD COLUMN subject_type ENUM('LECTURE','LABORATORY','LEC_LAB') NOT NULL DEFAULT 'LECTURE' AFTER description,
    ADD COLUMN deleted_at   DATETIME NULL COMMENT 'Set = hidden (soft delete)' AFTER is_active,
    ADD UNIQUE KEY uq_subjects_subject_no (subject_no);

-- ---------------------------------------------------------------------
-- attendance_sessions: the room actually used is REQUIRED (product decision).
--   room_id     a real room (pre-filled from the schedule, can be changed)
--   room_other  typed text when the teacher picks "Others…" — kept for
--               tracing; reports count it only as "Others"
--   Exactly one of the two is set (checked below and in application).
-- QR mode: the teacher opens QR scanning; TEACHER_MAYOR also lets the
-- section's mayor scan (scanner only, never the attendance list).
-- ---------------------------------------------------------------------
ALTER TABLE attendance_sessions
    ADD COLUMN room_id      INT UNSIGNED NULL COMMENT 'Room actually used' AFTER meeting_slot_id,
    ADD COLUMN room_other   VARCHAR(100) NULL COMMENT '"Others…" typed name' AFTER room_id,
    ADD COLUMN qr_mode      ENUM('OFF','TEACHER','TEACHER_MAYOR') NOT NULL DEFAULT 'OFF' AFTER status,
    ADD COLUMN qr_opened_at DATETIME NULL AFTER qr_mode,
    ADD KEY idx_att_sessions_room_date (room_id, session_date),
    ADD CONSTRAINT fk_att_sessions_room FOREIGN KEY (room_id) REFERENCES rooms(id),
    ADD CONSTRAINT chk_att_sessions_room CHECK ((room_id IS NULL) <> (room_other IS NULL));

-- How each record was marked (manual roll call or QR scan).
ALTER TABLE attendance_records
    ADD COLUMN method ENUM('MANUAL','QR') NOT NULL DEFAULT 'MANUAL' AFTER status;

-- ---------------------------------------------------------------------
-- users: one account-level QR token per person (project requirements §4.11, now in
-- v1.0.0). The QR shows this random token — never the user id or student
-- number (§12). It is stored as-is so the student can show the same QR any
-- time; it only works for attendance scanning, and "reset" makes a new one.
-- ---------------------------------------------------------------------
ALTER TABLE users
    ADD COLUMN qr_token            VARCHAR(64) NULL COMMENT 'Random account QR token (attendance only)',
    ADD COLUMN qr_token_rotated_at DATETIME NULL,
    ADD UNIQUE KEY uq_users_qr_token (qr_token);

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

-- =====================================================================
-- 008 — global switch: do defense / special class / org activity
-- bookings wait for the Program Head? 
--
--   booking_approval_required = '1'  the types in booking_approval_types
--                                     (default SPECIAL, DEFENSE, ORG) wait
--                                     for approval (PENDING), as before
--   booking_approval_required = '0'  nobody waits: every type is booked
--                                     straight away (APPROVED); the type
--                                     and purpose are just the reason
--
-- Only an admin account can change it (PUT /api/v1/settings, not with an
-- API key). INSERT IGNORE keeps a value an admin already set.
-- =====================================================================

INSERT IGNORE INTO settings (setting_key, setting_value, description) VALUES
 ('booking_approval_required', '1', 'Do defense / special class / org activity bookings wait for the Program Head? 1 = yes, 0 = book directly');

-- SPACE - Migration 009: External service integration records

CREATE TABLE IF NOT EXISTS calendar_events (
    id            INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    source_type   ENUM('RESERVATION','PETITION_SLOT') NOT NULL,
    source_id     INT UNSIGNED NOT NULL,
    event_id      VARCHAR(100) NOT NULL,
    payload_hash  CHAR(32) NULL COMMENT 'md5 of what was sent; NULL = not sent yet',
    synced_at     DATETIME NULL,
    last_error    VARCHAR(255) NULL,
    created_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at    TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    UNIQUE KEY uq_calendar_source (source_type, source_id),
    UNIQUE KEY uq_calendar_event (event_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO settings (setting_key, setting_value, description) VALUES
 ('email_notifications', '1', 'Also send notifications by email (Brevo)? 1 = yes, 0 = in-app only');

-- SPACE - Migration 010: Password sign-in

ALTER TABLE users
    ADD COLUMN password_hash VARCHAR(255) NULL
        COMMENT 'password_hash() of the SPACE password; NULL = Google-only account'
        AFTER google_sub;

INSERT IGNORE INTO settings (setting_key, setting_value, description) VALUES
 ('allow_any_email',     '1', 'Let any email register or sign in? 1 = any email, 0 = school domain only'),
 ('outside_signup_role', 'STUDENT', 'Role for a new account outside the school domain (e.g. Gmail): STUDENT, or empty = wait for an admin');
