-- Portal cloud: assinaturas, acesso cliente, notify por cliente, live gateway, faturas.

ALTER TABLE customers ADD COLUMN telegram_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE customers ADD COLUMN telegram_chat_ids VARCHAR(500);
ALTER TABLE customers ADD COLUMN whatsapp_enabled INTEGER NOT NULL DEFAULT 0;
ALTER TABLE customers ADD COLUMN whatsapp_phone VARCHAR(40);

ALTER TABLE users ADD COLUMN customer_id INTEGER REFERENCES customers (id);
CREATE INDEX IF NOT EXISTS idx_users_customer_id ON users (customer_id);

ALTER TABLE gateways ADD COLUMN snapshot_url VARCHAR(500);
ALTER TABLE gateways ADD COLUMN hls_url VARCHAR(500);

INSERT INTO roles (name, description)
SELECT 'CUSTOMER_USER', 'Acesso individual do cliente no portal cloud'
WHERE NOT EXISTS (SELECT 1 FROM roles WHERE name = 'CUSTOMER_USER');

CREATE TABLE IF NOT EXISTS subscriptions (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id     INTEGER      NOT NULL REFERENCES customers (id),
    plan_id         INTEGER      NOT NULL REFERENCES plans (id),
    status          VARCHAR(30)  NOT NULL DEFAULT 'TRIAL',
    started_at      TEXT         NOT NULL,
    next_due_at     TEXT,
    canceled_at     TEXT,
    notes           VARCHAR(500),
    created_at      TEXT         NOT NULL,
    updated_at      TEXT         NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_customer_id ON subscriptions (customer_id);

CREATE TABLE IF NOT EXISTS invoices (
    id               INTEGER PRIMARY KEY AUTOINCREMENT,
    subscription_id  INTEGER      NOT NULL REFERENCES subscriptions (id),
    customer_id      INTEGER      NOT NULL REFERENCES customers (id),
    amount_cents     INTEGER      NOT NULL,
    status           VARCHAR(30)  NOT NULL DEFAULT 'OPEN',
    due_at           TEXT         NOT NULL,
    paid_at          TEXT,
    external_ref     VARCHAR(120),
    provider         VARCHAR(40),
    notes            VARCHAR(500),
    created_at       TEXT         NOT NULL,
    updated_at       TEXT         NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_invoices_customer_id ON invoices (customer_id);
CREATE INDEX IF NOT EXISTS idx_invoices_subscription_id ON invoices (subscription_id);
