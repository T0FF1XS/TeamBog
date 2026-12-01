-- Select lanay_ui_dev explicitly before applying this migration.
-- Adds off-premise order metadata and operational records without rewriting existing sales.

ALTER TABLE orders
    MODIFY table_id INT UNSIGNED NULL;

CREATE TABLE IF NOT EXISTS order_fulfillment (
    order_id BIGINT UNSIGNED NOT NULL,
    fulfillment_type ENUM('takeout', 'delivery') NOT NULL,
    delivery_address VARCHAR(255) NOT NULL DEFAULT '',
    delivery_fee DECIMAL(10, 2) UNSIGNED NOT NULL DEFAULT 0,
    delivery_status ENUM('pending', 'preparing', 'out_for_delivery', 'completed', 'cancelled')
        NOT NULL DEFAULT 'pending',
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (order_id),
    KEY idx_order_fulfillment_type_status (fulfillment_type, delivery_status),
    CONSTRAINT fk_order_fulfillment_order
        FOREIGN KEY (order_id) REFERENCES orders (order_id)
        ON UPDATE CASCADE ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS order_discounts (
    order_id BIGINT UNSIGNED NOT NULL,
    amount DECIMAL(10, 2) UNSIGNED NOT NULL,
    reason VARCHAR(255) NOT NULL,
    authorized_by BIGINT UNSIGNED NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (order_id),
    CONSTRAINT fk_order_discount_order
        FOREIGN KEY (order_id) REFERENCES orders (order_id)
        ON UPDATE CASCADE ON DELETE CASCADE,
    CONSTRAINT fk_order_discount_staff
        FOREIGN KEY (authorized_by) REFERENCES staff (staff_id)
        ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS customer_feedback (
    feedback_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    rating TINYINT UNSIGNED NOT NULL,
    comment VARCHAR(500) NOT NULL DEFAULT '',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (feedback_id),
    KEY idx_customer_feedback_created (created_at),
    CONSTRAINT chk_customer_feedback_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS cashier_shifts (
    shift_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    staff_id BIGINT UNSIGNED NOT NULL,
    opened_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    opening_float DECIMAL(10, 2) UNSIGNED NOT NULL,
    closed_at TIMESTAMP NULL,
    expected_cash DECIMAL(10, 2) UNSIGNED NULL,
    counted_cash DECIMAL(10, 2) UNSIGNED NULL,
    variance DECIMAL(10, 2) NULL,
    PRIMARY KEY (shift_id),
    KEY idx_cashier_shifts_staff_opened (staff_id, opened_at),
    KEY idx_cashier_shifts_open (closed_at, staff_id),
    CONSTRAINT fk_cashier_shift_staff
        FOREIGN KEY (staff_id) REFERENCES staff (staff_id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
