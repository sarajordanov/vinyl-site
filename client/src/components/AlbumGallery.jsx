import { useId, useState } from "react";
import "./AlbumGallery.css";

// One view of the gallery. Shows the real image, or a fallback if it is missing or fails to load.
function View({ src, alt, caption, fallback, fallbackCaption }) {
  const [failed, setFailed] = useState(false);
  const real = src && !failed;

  return (
    <figure className="gallery-view">
      <div className="gallery-stage">
        {real ? <img src={src} alt={alt} onError={() => setFailed(true)} /> : fallback}
      </div>
      <figcaption>{real ? caption : fallbackCaption}</figcaption>
    </figure>
  );
}

// A record drawn in code. The front cover becomes the center label.
function DrawnRecord({ album }) {
  const clipId = `label-${useId().replace(/:/g, "")}`;

  return (
    <svg className="fallback-record" viewBox="0 0 200 200" role="img" aria-label={`Illustration of the ${album.title} record`}>
      <defs>
        <clipPath id={clipId}>
          <circle cx="100" cy="100" r="34" />
        </clipPath>
      </defs>
      <circle cx="100" cy="100" r="98" fill="#0d0624" stroke="#efe7d3" strokeOpacity="0.5" strokeWidth="2" />
      <g fill="none" stroke="#2b2158" strokeWidth="1.2">
        <circle cx="100" cy="100" r="88" />
        <circle cx="100" cy="100" r="78" />
        <circle cx="100" cy="100" r="68" />
        <circle cx="100" cy="100" r="58" />
        <circle cx="100" cy="100" r="48" />
      </g>
      <path d="M115 13 A88 88 0 0 1 167 43" fill="none" stroke="#fff" strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" />
      {album.cover_url ? (
        <image href={album.cover_url} x="66" y="66" width="68" height="68" clipPath={`url(#${clipId})`} preserveAspectRatio="xMidYMid slice" />
      ) : (
        <circle cx="100" cy="100" r="34" fill="#b7cf4f" />
      )}
      <circle cx="100" cy="100" r="3" fill="#efe7d3" />
    </svg>
  );
}

// A back cover made from the tracklist
function GeneratedBack({ album }) {
  return (
    <div className="fallback-back">
      <h3>{album.title}</h3>
      <p>{album.artist}</p>
      {album.tracks.length > 0 && (
        <ol>
          {album.tracks.slice(0, 14).map((track) => (
            <li key={track.position}>{track.position}. {track.title}</li>
          ))}
        </ol>
      )}
    </div>
  );
}

const views = [
  { key: "front", label: "Front" },
  { key: "back", label: "Back" },
  { key: "vinyl", label: "Vinyl" },
];

export default function AlbumGallery({ album }) {
  const [view, setView] = useState("front");
  const images = album.images ?? {};

  return (
    <div className="gallery">
      <div className="gallery-tabs">
        {views.map((item) => (
          <button
            key={item.key}
            type="button"
            aria-pressed={view === item.key}
            onClick={() => setView(item.key)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {view === "front" && (
        <View
          key="front"
          src={album.cover_url}
          alt={`Front cover of ${album.title} by ${album.artist}`}
          caption="Front cover"
          fallback={<div className="fallback-cover">{album.title}</div>}
          fallbackCaption="No cover image yet"
        />
      )}

      {view === "back" && (
        <View
          key="back"
          src={images.back}
          alt={`Back cover of ${album.title} by ${album.artist}`}
          caption="Back cover"
          fallback={<GeneratedBack album={album} />}
          fallbackCaption="Back cover (illustration, no photo available)"
        />
      )}

      {view === "vinyl" && (
        <View
          key="vinyl"
          src={images.vinyl}
          alt={`The ${album.title} vinyl record`}
          caption="The record"
          fallback={<DrawnRecord album={album} />}
          fallbackCaption="The record (illustration, no photo available)"
        />
      )}
    </div>
  );
}