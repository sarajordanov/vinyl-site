-- The Stripe payment that belongs to this order
ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_intent_id TEXT UNIQUE;