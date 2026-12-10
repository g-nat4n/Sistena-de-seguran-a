-- Camada empresa (multi-loja): planos, clientes, gateways.
-- Instalações atuais continuam válidas (customer_id/plan_id opcionais).

CREATE TABLE plans (
    id                  INTEGER PRIMARY KEY AUTOINCREMENT,
    code                VARCHAR(40)  NOT NULL UNIQUE,
    name                VARCHAR(120) NOT NULL,
    max_cameras         INTEGER      NOT NULL DEFAULT 2,
    monthly_price_cents INTEGER      NOT NULL DEFAULT 0,
    active              INTEGER      NOT NULL DEFAULT 1,
    notes               VARCHAR(500),
    created_at          TEXT NOT NULL,
    updated_at          TEXT NOT NULL
);

CREATE TABLE customers (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    name       VARCHAR(160) NOT NULL,
    document   VARCHAR(40),
    email      VARCHAR(160),
    phone      VARCHAR(40),
    active     INTEGER      NOT NULL DEFAULT 1,
    plan_id    INTEGER REFERENCES plans (id),
    notes      VARCHAR(500),
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);

CREATE INDEX idx_customers_plan_id ON customers (plan_id);

CREATE TABLE gateways (
    id          INTEGER PRIMARY KEY AUTOINCREMENT,
    customer_id INTEGER      NOT NULL REFERENCES customers (id),
    store_id    INTEGER REFERENCES stores (id),
    device_key  VARCHAR(64)  NOT NULL UNIQUE,
    name        VARCHAR(120) NOT NULL,
    status      VARCHAR(30)  NOT NULL DEFAULT 'PENDING',
    last_seen_at TEXT,
    notes       VARCHAR(500),
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);

CREATE INDEX idx_gateways_customer_id ON gateways (customer_id);
CREATE INDEX idx_gateways_store_id ON gateways (store_id);

ALTER TABLE stores ADD COLUMN customer_id INTEGER REFERENCES customers (id);
ALTER TABLE stores ADD COLUMN plan_id INTEGER REFERENCES plans (id);
ALTER TABLE stores ADD COLUMN max_cameras INTEGER;

CREATE INDEX idx_stores_customer_id ON stores (customer_id);

INSERT INTO plans (code, name, max_cameras, monthly_price_cents, active, notes, created_at, updated_at)
VALUES
    ('RESIDENTIAL_2', 'Residencial 2 câmeras', 2, 10000, 1, 'Plano inicial residencial', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('BUSINESS_8', 'Comércio 8 câmeras', 8, 29900, 1, 'Plano comércio', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
    ('ENTERPRISE_32', 'Empresa 32 câmeras', 32, 89900, 1, 'Plano empresa/condomínio', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
