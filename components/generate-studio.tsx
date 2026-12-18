"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { genres } from "../lib/music-options";
import { renderTrack, saveLocalTrack } from "../lib/generate";

const MOODS = ["Energetic", "Chill", "Emotional", "Dark", "Happy"];
const IDEAS = [
  "Lagos night drive, smooth log drum bounce",
  "Sunday morning gospel piano and soft choir pads",
  "Rainy London lo-fi for studying",
  "Festival EDM drop, hands in the air",
  "Cinematic trailer, strings rising to a hero moment",
];

export function GenerateStudio() {
  const [prompt, setPrompt] = useState(IDEAS[0]);
  const [genre, setGenre] = useState<string>("Afrobeats");
  const [mood, setMood] = useState("Energetic");
  const [tempo, setTempo] = useState(104);
  const [title, setTitle] = useState("");
  const [artist, setArtist] = useState("");
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const [audioUrl, setAudioUrl] = useState("");
  const blobRef = useRef<Blob | null>(null);

  async function generate() {
    setBusy(true); setStatus("Forging your track — chords, bass, drums, melody…");
    try {
      const blob = await renderTrack({ prompt, genre, mood, tempo });
      blobRef.current = blob;
      setAudioUrl(URL.createObjectURL(blob));
      if (!title) setTitle(prompt.split(",")[0].slice(0, 60));
      setStatus("Done. Press play — regenerate with a new prompt for a different take.");
    } catch {
      setStatus("Generation failed in this browser. Try again.");
    } finally { setBusy(false); }
  }

  async function publish() {
    if (!blobRef.current) return;
    const reader = new FileReader();
    reader.onload = () => {
      saveLocalTrack({
        id: `local-${Date.now()}`, title: title || "Untitled forge",
        artist_name: artist || "Soundforge AI", genre,
        description: `Generated on Soundforge from: “${prompt}”`,
        duration_seconds: 24, created_at: new Date().toISOString(),
        audio_url: String(reader.result),
      });
      setStatus("Published to the catalog on this device — open Explore to hear it in the list. Sign in and upload the WAV to publish for everyone.");
    };
    reader.readAsDataURL(blobRef.current);
  }

  return (
    <main className="music-page section-wrap generate-page">
      <div className="music-page-heading">
        <p className="eyebrow">SOUNDFORGE STUDIO</p>
        <h1>Generate music. <span>Publish it. Get heard.</span></h1>
        <p>Describe a vibe, pick a genre and mood — Soundforge forges an original instrumental in your browser. Download it, or publish straight to the catalog.</p>
      </div>

      <section className="generate-card" aria-label="Generate a track">
        <label className="generate-field">
          <span>Describe your track</span>
          <textarea value={prompt} onChange={(e) => setPrompt(e.target.value)} rows={3} maxLength={200} />
        </label>
        <div className="generate-ideas">
          {IDEAS.map((idea) => (
            <button key={idea} type="button" onClick={() => setPrompt(idea)}>{idea}</button>
          ))}
        </div>
        <div className="generate-grid">
          <label className="generate-field"><span>Genre</span>
            <select value={genre} onChange={(e) => setGenre(e.target.value)}>
              {genres.map((g) => <option key={g}>{g}</option>)}
            </select>
          </label>
          <label className="generate-field"><span>Mood</span>
            <select value={mood} onChange={(e) => setMood(e.target.value)}>
              {MOODS.map((m) => <option key={m}>{m}</option>)}
            </select>
          </label>
          <label className="generate-field"><span>Tempo · {tempo} BPM</span>
            <input type="range" min={70} max={140} value={tempo} onChange={(e) => setTempo(Number(e.target.value))} />
          </label>
        </div>
        <button className="music-primary-link generate-button" type="button" onClick={() => void generate()} disabled={busy || !prompt.trim()}>
          {busy ? "Forging…" : "✦ Generate track"}
        </button>
        {status && <p className="music-notice" role="status">{status}</p>}

        {audioUrl && (
          <div className="generate-result">
            <div className="generate-wave" aria-hidden="true">
              {Array.from({ length: 48 }).map((_, i) => (
                <span key={i} style={{ height: `${18 + Math.abs(Math.sin(i * 1.7)) * 70}%` }} />
              ))}
            </div>
            <audio src={audioUrl} controls preload="metadata" aria-label="Generated track preview" />
            <div className="generate-grid">
              <label className="generate-field"><span>Track title</span>
                <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={80} placeholder="Name your track" />
              </label>
              <label className="generate-field"><span>Artist name</span>
                <input value={artist} onChange={(e) => setArtist(e.target.value)} maxLength={60} placeholder="Your artist name" />
              </label>
            </div>
            <div className="generate-actions">
              <button className="music-primary-link" type="button" onClick={() => void publish()}>Publish to catalog</button>
              <a className="generate-download" href={audioUrl} download={`${(title || "soundforge-track").replace(/\s+/g, "-").toLowerCase()}.wav`}>Download WAV</a>
              <Link className="generate-download" href="/explore">Open Explore ↗</Link>
            </div>
          </div>
        )}
      </section>

      <section className="home-highlight-grid generate-steps">
        <article className="home-highlight-card"><span className="home-highlight-number">01 / GENERATE</span><h3>Forge an idea.</h3><p>Prompt, genre, mood, tempo — an original instrumental in seconds, royalty-free to use.</p></article>
        <article className="home-highlight-card"><span className="home-highlight-number">02 / PUBLISH</span><h3>Share it here.</h3><p>Publish generated tracks to the catalog, or upload your own MP3 as an artist.</p><Link href="/create">Upload a track ↗</Link></article>
        <article className="home-highlight-card"><span className="home-highlight-number">03 / LISTEN</span><h3>Get discovered.</h3><p>Listeners stream, like and playlist your music from Explore and their Library.</p><Link href="/explore">Explore music ↗</Link></article>
      </section>
    </main>
  );
}
