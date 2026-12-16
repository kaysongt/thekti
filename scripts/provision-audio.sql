-- Audio is shipped as encrypted assets because the course repository is public.
-- Provision secrets separately. Only course metadata is committed to source control.
CREATE SCHEMA IF NOT EXISTS kti_media;
CREATE TABLE IF NOT EXISTS kti_media.audio_keys (
    course_slug text NOT NULL,
    edition text NOT NULL,
    key_bytes bytea NOT NULL CHECK (octet_length(key_bytes) = 32),
    PRIMARY KEY (course_slug, edition)
);
