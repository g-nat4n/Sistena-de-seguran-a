CREATE TABLE IF NOT EXISTS plans (
    id                  BIGSERIAL PRIMARY KEY,
    code                VARCHAR(40)  NOT NULL UNIQUE,
    name                VARCHAR(120) NOT NULL,
    max_cameras         INTEGER      NOT NULL DEFAULT 2,
    monthly_price_cents INTEGER      NOT NULL DEFAULT 0,
    active              BOOLEAN      NOT NULL DEFAULT TRUE,
    notes               VARCHAR(500),
    created_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at          TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS customers (
    id         BIGSERIAL PRIMARY KEY,
    name       VARCHAR(160) NOT NULL,
    document   VARCHAR(40),
    email      VARCHAR(160),
    phone      VARCHAR(40),
    active     BOOLEAN      NOT NULL DEFAULT TRUE,
    plan_id    BIGINT REFERENCES plans (id),
    notes      VARCHAR(500),
    created_at TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_plan_id ON customers (plan_id);

CREATE TABLE IF NOT EXISTS gateways (
    id           BIGSERIAL PRIMARY KEY,
    customer_id  BIGINT       NOT NULL REFERENCES customers (id),
    store_id     BIGINT REFERENCES stores (id),
    device_key   VARCHAR(64)  NOT NULL UNIQUE,
    name         VARCHAR(120) NOT NULL,
    status       VARCHAR(30)  NOT NULL DEFAULT 'PENDING',
    last_seen_at TIMESTAMPTZ,
    notes        VARCHAR(500),
    created_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at   TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_gateways_customer_id ON gateways (customer_id);
CREATE INDEX IF NOT EXISTS idx_gateways_store_id ON gateways (store_id);

ALTER TABLE stores ADD COLUMN IF NOT EXISTS customer_id BIGINT REFERENCES customers (id);
ALTER TABLE stores ADD COLUMN IF NOT EXISTS plan_id BIGINT REFERENCES plans (id);
ALTER TABLE stores ADD COLUMN IF NOT EXISTS max_cameras INTEGER;

CREATE INDEX IF NOT EXISTS idx_stores_customer_id ON stores (customer_id);

INSERT INTO plans (code, name, max_cameras, monthly_price_cents, active, notes, created_at, updated_at)
VALUES
    ('RESIDENTIAL_2', 'Residencial 2 câmeras', 2, 10000, TRUE, 'Plano inicial residencial', NOW(), NOW()),
    ('BUSINESS_8', 'Comércio 8 câmeras', 8, 29900, TRUE, 'Plano comércio', NOW(), NOW()),
    ('ENTERPRISE_32', 'Empresa 32 câmeras', 32, 89900, TRUE, 'Plano empresa/condomínio', NOW(), NOW())
ON CONFLICT (code) DO NOTHING;
