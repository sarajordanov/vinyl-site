-- Remember which MusicBrainz release each album was matched to
ALTER TABLE albums ADD COLUMN IF NOT EXISTS mbid TEXT;

-- Extra images per album: the back cover and the photo of the disc
CREATE TABLE IF NOT EXISTS album_images (
  id        SERIAL PRIMARY KEY,
  album_id  INTEGER NOT NULL REFERENCES albums(id) ON DELETE CASCADE,
  kind      TEXT NOT NULL CHECK (kind IN ('back', 'vinyl')),
  url       TEXT NOT NULL,
  UNIQUE (album_id, kind)
);