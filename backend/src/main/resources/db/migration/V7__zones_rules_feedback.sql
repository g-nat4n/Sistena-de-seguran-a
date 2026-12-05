CREATE TABLE camera_zones (
    camera_id   INTEGER PRIMARY KEY REFERENCES cameras (id) ON DELETE CASCADE,
    zones_json  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
);

CREATE TABLE behavior_rules (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    store_id        INTEGER      NOT NULL REFERENCES stores (id),
    camera_id       INTEGER REFERENCES cameras (id) ON DELETE CASCADE,
    code            VARCHAR(64)  NOT NULL,
    label           VARCHAR(120) NOT NULL,
    base_type       VARCHAR(40)  NOT NULL,
    priority        VARCHAR(20)  NOT NULL,
    enabled         INTEGER      NOT NULL DEFAULT 1,
    params_json     TEXT,
    notes           VARCHAR(500),
    created_at      TEXT NOT NULL,
    updated_at      TEXT NOT NULL,
    UNIQUE (store_id, code)
);

CREATE INDEX idx_behavior_rules_store ON behavior_rules (store_id);
CREATE INDEX idx_behavior_rules_camera ON behavior_rules (camera_id);

CREATE TABLE alert_feedback (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    alert_id        INTEGER      NOT NULL REFERENCES alerts (id) ON DELETE CASCADE,
    camera_id       INTEGER REFERENCES cameras (id),
    alert_type      VARCHAR(40)  NOT NULL,
    verdict         VARCHAR(20)  NOT NULL,
    notes           VARCHAR(500),
    evidence_url    VARCHAR(1000),
    created_at      TEXT NOT NULL
);

CREATE INDEX idx_alert_feedback_alert ON alert_feedback (alert_id);
CREATE INDEX idx_alert_feedback_type ON alert_feedback (alert_type);

ALTER TABLE detection_configurations ADD COLUMN params_json TEXT;
