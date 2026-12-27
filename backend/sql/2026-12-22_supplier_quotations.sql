-- Supplier quotations: the requester saves Collection Requirements with product type and description only; quantity,
-- unit price and line totals are entered by suppliers in their proposals and stored on the proposal's line items.
--
--  * collection_line_items.quantity, unit_price, line_total and specimen_requests.quantity become nullable. Existing
--    rows keep their values; the existing CHECK constraints stay and pass for NULL.
--  * proposal_line_items.request_line_item_id links each proposal line to the request line it quotes, so several
--    suppliers can quote different quantities and prices for the same Request ID without touching the request.
--
-- Additive only: nothing is dropped or deleted and no existing row is changed. The backend runs the same statements on
-- startup (SupplierQuotationSchema.java), so running this by hand is optional. Safe to run more than once.
-- Run in pgAdmin (portal_db -> Query Tool).

ALTER TABLE collection_line_items ALTER COLUMN quantity DROP NOT NULL;
ALTER TABLE collection_line_items ALTER COLUMN unit_price DROP NOT NULL;
ALTER TABLE collection_line_items ALTER COLUMN line_total DROP NOT NULL;
ALTER TABLE specimen_requests ALTER COLUMN quantity DROP NOT NULL;

ALTER TABLE proposal_line_items ADD COLUMN IF NOT EXISTS request_line_item_id BIGINT;
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint
                    WHERE conrelid = 'proposal_line_items'::regclass AND contype = 'f'
                      AND pg_get_constraintdef(oid) ILIKE '%(request_line_item_id)%') THEN
        ALTER TABLE proposal_line_items ADD CONSTRAINT fk_proposal_line_items_request_line
            FOREIGN KEY (request_line_item_id) REFERENCES collection_line_items (id) ON DELETE SET NULL;
    END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_proposal_line_items_request_line ON proposal_line_items (request_line_item_id);
