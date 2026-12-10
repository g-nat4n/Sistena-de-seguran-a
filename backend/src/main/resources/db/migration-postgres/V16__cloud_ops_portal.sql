ALTER TABLE customers ADD COLUMN IF NOT EXISTS telegram_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS telegram_chat_ids VARCHAR(500);
ALTER TABLE customers ADD COLUMN IF NOT EXISTS whatsapp_enabled BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE customers ADD COLUMN IF NOT EXISTS whatsapp_phone VARCHAR(40);

ALTER TABLE users ADD COLUMN IF NOT EXISTS customer_id BIGINT REFERENCES customers (id);
CREATE INDEX IF NOT EXISTS idx_users_customer_id ON users (customer_id);

ALTER TABLE gateways ADD COLUMN IF NOT EXISTS snapshot_url VARCHAR(500);
ALTER TABLE gateways ADD COLUMN IF NOT EXISTS hls_url VARCHAR(500);

INSERT INTO roles (name, description)
VALUES ('CUSTOMER_USER', 'Acesso individual do cliente no portal cloud')
ON CONFLICT (name) DO NOTHING;

CREATE TABLE IF NOT EXISTS subscriptions (
    id              BIGSERIAL PRIMARY KEY,
    customer_id     BIGINT       NOT NULL REFERENCES customers (id),
    plan_id         BIGINT       NOT NULL REFERENCES plans (id),
    status          VARCHAR(30)  NOT NULL DEFAULT 'TRIAL',
    started_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    next_due_at     TIMESTAMPTZ,
    canceled_at     TIMESTAMPTZ,
    notes           VARCHAR(500),
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_customer_id ON subscriptions (customer_id);

CREATE TABLE IF NOT EXISTS invoices (
    id               BIGSERIAL PRIMARY KEY,
    subscription_id  BIGINT       NOT NULL REFERENCES subscriptions (id),
    customer_id      BIGINT       NOT NULL REFERENCES customers (id),
    amount_cents     INTEGER      NOT NULL,
    status           VARCHAR(30)  NOT NULL DEFAULT 'OPEN',
    due_at           TIMESTAMPTZ  NOT NULL,
    paid_at          TIMESTAMPTZ,
    external_ref     VARCHAR(120),
    provider         VARCHAR(40),
    notes            VARCHAR(500),
    created_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_invoices_customer_id ON invoices (customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_subscription_id ON invoices (subscription_id);
