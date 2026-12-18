-- SPACE - Migration 010: Password sign-in

ALTER TABLE users
    ADD COLUMN password_hash VARCHAR(255) NULL
        COMMENT 'password_hash() of the SPACE password; NULL = Google-only account'
        AFTER google_sub;

INSERT IGNORE INTO settings (setting_key, setting_value, description) VALUES
 ('allow_any_email',     '1', 'Let any email register or sign in? 1 = any email, 0 = school domain only'),
 ('outside_signup_role', 'STUDENT', 'Role for a new account outside the school domain (e.g. Gmail): STUDENT, or empty = wait for an admin');
