CREATE TABLE device_push_tokens (
    id          BIGSERIAL PRIMARY KEY,
    user_id     BIGINT       NOT NULL REFERENCES users (id),
    token       VARCHAR(512) NOT NULL UNIQUE,
    platform    VARCHAR(30)  NOT NULL DEFAULT 'android',
    created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
    updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_device_push_tokens_user ON device_push_tokens (user_id);
