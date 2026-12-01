-- Select the intended application database before running this migration.

CREATE TABLE IF NOT EXISTS service_requests (
    request_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    table_id INT UNSIGNED NOT NULL,
    request_type ENUM('bill', 'waiter') NOT NULL,
    status ENUM('pending', 'resolved') NOT NULL DEFAULT 'pending',
    resolved_by BIGINT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP NULL,
    PRIMARY KEY (request_id),
    KEY idx_service_requests_pending (status, created_at),
    KEY idx_service_requests_table (table_id, request_id),
    CONSTRAINT fk_service_request_table
        FOREIGN KEY (table_id) REFERENCES dining_tables (table_id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_service_request_staff
        FOREIGN KEY (resolved_by) REFERENCES staff (staff_id)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cash_closeouts (
    closeout_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    close_date DATE NOT NULL,
    opening_float DECIMAL(10, 2) UNSIGNED NOT NULL,
    expected_cash DECIMAL(10, 2) UNSIGNED NOT NULL,
    counted_cash DECIMAL(10, 2) UNSIGNED NOT NULL,
    variance DECIMAL(10, 2) NOT NULL,
    staff_id BIGINT UNSIGNED NULL,
    closed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (closeout_id),
    UNIQUE KEY uq_cash_closeouts_date (close_date),
    CONSTRAINT fk_cash_closeout_staff
        FOREIGN KEY (staff_id) REFERENCES staff (staff_id)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_ready_events (
    order_id BIGINT UNSIGNED NOT NULL,
    ready_at DATETIME NOT NULL,
    PRIMARY KEY (order_id),
    CONSTRAINT fk_order_ready_event_order
        FOREIGN KEY (order_id) REFERENCES orders (order_id)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS audit_events (
    audit_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    staff_id BIGINT UNSIGNED NULL,
    action_key VARCHAR(60) NOT NULL,
    entity_type VARCHAR(40) NOT NULL,
    entity_id BIGINT UNSIGNED NULL,
    details LONGTEXT NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (audit_id),
    KEY idx_audit_events_created (created_at),
    KEY idx_audit_events_entity (entity_type, entity_id),
    CONSTRAINT fk_audit_event_staff
        FOREIGN KEY (staff_id) REFERENCES staff (staff_id)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
