package com.example.demo.service;

import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Supplier quotations: Collection Requirements are saved without quantity or pricing, which suppliers enter in their
 * proposals instead. spring.jpa.hibernate.ddl-auto=update never drops a NOT NULL, so on startup:
 *  - collection_line_items.quantity, unit_price and line_total and specimen_requests.quantity become nullable;
 *  - proposal_line_items gets request_line_item_id, linking each proposal line to its original request line
 *    (Hibernate adds the column too; this also makes it ON DELETE SET NULL and indexes it).
 * Additive and idempotent: no row is changed or removed, existing CHECK constraints stay (they pass for NULL). Same
 * statements as backend/sql/2026-12-22_supplier_quotations.sql.
 */
@Component
public class SupplierQuotationSchema {

    static final String SCHEMA_SQL = """
            DO $$
            BEGIN
                IF to_regclass('collection_line_items') IS NOT NULL THEN
                    ALTER TABLE collection_line_items ALTER COLUMN quantity DROP NOT NULL;
                    ALTER TABLE collection_line_items ALTER COLUMN unit_price DROP NOT NULL;
                    ALTER TABLE collection_line_items ALTER COLUMN line_total DROP NOT NULL;
                END IF;
                IF to_regclass('specimen_requests') IS NOT NULL THEN
                    ALTER TABLE specimen_requests ALTER COLUMN quantity DROP NOT NULL;
                END IF;
                IF to_regclass('proposal_line_items') IS NOT NULL AND to_regclass('collection_line_items') IS NOT NULL THEN
                    ALTER TABLE proposal_line_items ADD COLUMN IF NOT EXISTS request_line_item_id BIGINT;
                    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                                    WHERE conrelid = 'proposal_line_items'::regclass AND contype = 'f'
                                      AND pg_get_constraintdef(oid) ILIKE '%(request_line_item_id)%') THEN
                        ALTER TABLE proposal_line_items ADD CONSTRAINT fk_proposal_line_items_request_line
                            FOREIGN KEY (request_line_item_id) REFERENCES collection_line_items (id) ON DELETE SET NULL;
                    END IF;
                    CREATE INDEX IF NOT EXISTS idx_proposal_line_items_request_line
                        ON proposal_line_items (request_line_item_id);
                END IF;
            END $$""";

    private final JdbcTemplate jdbc;

    public SupplierQuotationSchema(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    @EventListener(ApplicationReadyEvent.class)
    @Order(1)
    @Transactional
    public void update() {
        jdbc.execute(SCHEMA_SQL);
    }
}
