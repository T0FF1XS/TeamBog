-- Select the intended application database before running this migration.

CREATE TABLE IF NOT EXISTS catering_bookings (
    booking_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    customer_name VARCHAR(100) NOT NULL,
    contact_phone VARCHAR(40) NOT NULL,
    event_at DATETIME NOT NULL,
    event_address VARCHAR(255) NOT NULL,
    guest_count SMALLINT UNSIGNED NOT NULL,
    details TEXT NOT NULL,
    status ENUM('pending', 'confirmed', 'completed', 'cancelled')
        NOT NULL DEFAULT 'pending',
    created_by BIGINT UNSIGNED NULL,
    updated_by BIGINT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (booking_id),
    KEY idx_catering_bookings_event_status (event_at, status),
    KEY idx_catering_bookings_created (created_at),
    CONSTRAINT fk_catering_booking_created_by
        FOREIGN KEY (created_by) REFERENCES staff (staff_id)
        ON UPDATE CASCADE ON DELETE SET NULL,
    CONSTRAINT fk_catering_booking_updated_by
        FOREIGN KEY (updated_by) REFERENCES staff (staff_id)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
