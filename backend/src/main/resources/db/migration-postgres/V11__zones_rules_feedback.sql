CREATE TABLE camera_zones (
    camera_id   BIGINT PRIMARY KEY REFERENCES cameras (id) ON DELETE CASCADE,
    zones_json  TEXT NOT NULL,
    updated_at  TIMESTAMPTZ NOT NULL
);

CREATE TABLE behavior_rules (
    id              BIGSERIAL PRIMARY KEY,
    store_id        BIGINT       NOT NULL REFERENCES stores (id),
    camera_id       BIGINT REFERENCES cameras (id) ON DELETE CASCADE,
    code            VARCHAR(64)  NOT NULL,
    label           VARCHAR(120) NOT NULL,
    base_type       VARCHAR(40)  NOT NULL,
    priority        VARCHAR(20)  NOT NULL,
    enabled         BOOLEAN      NOT NULL DEFAULT TRUE,
    params_json     TEXT,
    notes           VARCHAR(500),
    created_at      TIMESTAMPTZ NOT NULL,
    updated_at      TIMESTAMPTZ NOT NULL,
    UNIQUE (store_id, code)
);

CREATE INDEX idx_behavior_rules_store ON behavior_rules (store_id);
CREATE INDEX idx_behavior_rules_camera ON behavior_rules (camera_id);

CREATE TABLE alert_feedback (
    id              BIGSERIAL PRIMARY KEY,
    alert_id        BIGINT       NOT NULL REFERENCES alerts (id) ON DELETE CASCADE,
    camera_id       BIGINT REFERENCES cameras (id),
    alert_type      VARCHAR(40)  NOT NULL,
    verdict         VARCHAR(20)  NOT NULL,
    notes           VARCHAR(500),
    evidence_url    VARCHAR(1000),
    created_at      TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_alert_feedback_alert ON alert_feedback (alert_id);
CREATE INDEX idx_alert_feedback_type ON alert_feedback (alert_type);

ALTER TABLE detection_configurations ADD COLUMN IF NOT EXISTS params_json TEXT;
