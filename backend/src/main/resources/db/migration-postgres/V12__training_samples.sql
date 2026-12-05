CREATE TABLE training_samples (
    id              BIGSERIAL PRIMARY KEY,
    store_id        BIGINT       NOT NULL REFERENCES stores (id),
    camera_id       BIGINT REFERENCES cameras (id) ON DELETE SET NULL,
    alert_type      VARCHAR(40)  NOT NULL,
    label           VARCHAR(120) NOT NULL,
    verdict         VARCHAR(20)  NOT NULL,
    media_url       VARCHAR(1000) NOT NULL,
    notes           VARCHAR(500),
    created_at      TIMESTAMPTZ NOT NULL
);

CREATE INDEX idx_training_samples_type ON training_samples (alert_type);
CREATE INDEX idx_training_samples_store ON training_samples (store_id);
