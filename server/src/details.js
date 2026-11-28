import pool from "./db.js";

const USER_AGENT = `VinylPortfolio/0.1 ( ${process.env.MB_CONTACT ?? "no-contact-set"} )`;
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const escape = (text) => text.replace(/(["\\])/g, "\\$1");

// Does this release have a vinyl disc? (CDs, digital releases and so on are rejected)
const isVinyl = (release) => release.media?.some((m) => /vinyl/i.test(m.format ?? ""));

// Fetch JSON. If the site says "busy" (503) or "too fast" (429), wait and try again.
async function getJson(url, tries = 5) {
  for (let attempt = 1; attempt <= tries; attempt++) {
    const res = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    });

    if (res.status === 404) return null;
    if (res.ok) return res.json();

    if ((res.status === 503 || res.status === 429) && attempt < tries) {
      const pause = attempt * 5000;
      console.log(`  Busy (${res.status}), waiting ${pause / 1000}s and trying again...`);
      await wait(pause);
      continue;
    }
    throw new Error(`${res.status} for ${url}`);
  }
}

// Find up to 4 matching releases that are on vinyl
async function findVinylReleases(album) {
  const query = encodeURIComponent(
    `release:"${escape(album.title)}" AND artist:"${escape(album.artist)}" AND status:official`
  );
  const data = await getJson(`https://musicbrainz.org/ws/2/release/?query=${query}&limit=25&fmt=json`);
  await wait(1600); // MusicBrainz allows about one request per second, so stay well under
  return (data?.releases ?? [])
    .filter((release) => release.score >= 90 && isVinyl(release))
    .slice(0, 4)
    .map((release) => release.id);
}

// Look for the back cover and the photo of the disc in the Cover Art Archive
async function findImages(id) {
  const art = await getJson(`https://coverartarchive.org/release/${id}`);
  await wait(500);
  const images = {};
  for (const [kind, type] of [["back", "Back"], ["vinyl", "Medium"]]) {
    const image = art?.images?.find((item) => item.types?.includes(type));
    if (!image) continue;
    images[kind] = (image.thumbnails?.["500"] ?? image.thumbnails?.large ?? image.image).replace(/^http:/, "https:");
  }
  return images;
}

try {
  const { rows } = await pool.query(
    "SELECT id, title, artist FROM albums WHERE mbid IS NULL ORDER BY id"
  );

  for (const album of rows) {
    try {
      const ids = await findVinylReleases(album);
      if (ids.length === 0) {
        console.log(`No vinyl release found: ${album.artist} - ${album.title}`);
        continue;
      }

      // Among the vinyl releases, keep the one with the most photos
      let best = null;
      for (const id of ids) {
        const release = await getJson(
          `https://musicbrainz.org/ws/2/release/${id}?inc=recordings+labels+media&fmt=json`
        );
        await wait(1600);
        if (!release) continue;

        const images = await findImages(id);
        const score = (images.back ? 2 : 0) + (images.vinyl ? 1 : 0);
        if (!best || score > best.score) best = { id, release, images, score };
        if (score === 3) break; // back and disc found, no need to look further
      }
      if (!best) continue;

      const { id, release, images } = best;
      const media = (release.media ?? []).filter((m) => /vinyl/i.test(m.format ?? ""));

      // Tracks: only if this album has none yet
      const existing = await pool.query("SELECT 1 FROM tracks WHERE album_id = $1 LIMIT 1", [album.id]);
      let trackCount = 0;
      if (existing.rowCount === 0) {
        let position = 1;
        for (const disc of media) {
          for (const track of disc.tracks ?? []) {
            await pool.query(
              "INSERT INTO tracks (album_id, position, title) VALUES ($1, $2, $3)",
              [album.id, position++, track.title]
            );
            trackCount++;
          }
        }
      }

      for (const [kind, url] of Object.entries(images)) {
        await pool.query(
          `INSERT INTO album_images (album_id, kind, url) VALUES ($1, $2, $3)
           ON CONFLICT (album_id, kind) DO UPDATE SET url = EXCLUDED.url`,
          [album.id, kind, url]
        );
      }

      // Details about the release. Saved last, so a failed album is retried next time.
      await pool.query(
        `UPDATE albums SET
           mbid = $1,
           label = COALESCE($2, label),
           release_year = COALESCE($3, release_year),
           format = COALESCE($4, format),
           discs = COALESCE($5, discs)
         WHERE id = $6`,
        [
          id,
          release["label-info"]?.[0]?.label?.name ?? null,
          parseInt(release.date, 10) || null,
          media[0]?.format ?? null,
          media.length ? `${media.length} ${media.length === 1 ? "disc" : "discs"}` : null,
          album.id,
        ]
      );

      console.log(
        `${album.artist} - ${album.title}: ${media[0]?.format ?? "vinyl"}, ${trackCount} tracks, back ${images.back ? "yes" : "no"}, vinyl photo ${images.vinyl ? "yes" : "no"}`
      );
    } catch (error) {
      console.log(`Failed: ${album.artist} - ${album.title} (${error.message})`);
    }
  }
  console.log("Done.");
} catch (error) {
  console.error("Details failed:", error);
} finally {
  await pool.end();
}