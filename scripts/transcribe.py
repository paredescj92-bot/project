"""Transcribe a video/audio file or a URL (YouTube etc.) to text.

Usage:
    python transcribe.py <file-or-url> [--model small] [--lang en] [--json] [--whisper]

Default: writes <name>.txt and <name>.srt next to the input (cwd for URLs).
--json : print one JSON object {title, author, transcript, source} to stdout
         (progress goes to stderr, no files are written). Used by the web app.
--whisper : skip YouTube's own captions and always run Whisper.

For YouTube URLs, existing captions are used when available (fast); otherwise
the audio is downloaded and transcribed locally with Whisper.
Models: tiny, base, small (default), medium, large-v3.
"""
import argparse
import json
import os
import re
import sys
import tempfile
from pathlib import Path


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def fmt_ts(t):
    ms = int(t * 1000)
    h, ms = divmod(ms, 3600000)
    m, ms = divmod(ms, 60000)
    s, ms = divmod(ms, 1000)
    return f"{h:02}:{m:02}:{s:02},{ms:03}"


def ffmpeg_dir():
    import imageio_ffmpeg

    return os.path.dirname(imageio_ffmpeg.get_ffmpeg_exe())


def parse_vtt(text):
    """Turn a WebVTT caption file into plain text, dropping timing and duplicate rolling lines."""
    lines, last = [], ""
    for raw in text.splitlines():
        line = raw.strip()
        if not line or line.startswith(("WEBVTT", "Kind:", "Language:", "NOTE")) or "-->" in line:
            continue
        line = re.sub(r"<[^>]+>", "", line).strip()
        if line and line != last:
            lines.append(line)
            last = line
    return " ".join(lines)


def fetch_captions(url, outdir):
    """Return (info, transcript|None) using YouTube's own subtitles."""
    import yt_dlp

    opts = {
        "skip_download": True,
        "writesubtitles": True,
        "writeautomaticsub": True,
        "subtitleslangs": ["en", "en-orig"],
        "subtitlesformat": "vtt",
        "outtmpl": os.path.join(outdir, "cap.%(ext)s"),
        "quiet": True,
        "noprogress": True,
        "no_warnings": True,
    }
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=True)
    vtts = sorted(Path(outdir).glob("cap*.vtt"))
    if not vtts:
        return info, None
    text = parse_vtt(vtts[0].read_text(encoding="utf-8", errors="ignore"))
    return info, (text if len(text) >= 40 else None)


def download_audio(url, outdir):
    import yt_dlp

    opts = {
        "format": "bestaudio/best",
        "outtmpl": os.path.join(outdir, "audio.%(ext)s"),
        "ffmpeg_location": ffmpeg_dir(),
        "quiet": True,
        "noprogress": True,
        "no_warnings": True,
    }
    with yt_dlp.YoutubeDL(opts) as ydl:
        info = ydl.extract_info(url, download=True)
        return info, Path(ydl.prepare_filename(info))


def whisper_segments(path, model_name, lang):
    from faster_whisper import WhisperModel

    log(f"Loading Whisper model '{model_name}' (first run downloads it)...")
    model = WhisperModel(model_name, device="cpu", compute_type="int8")
    segments, info = model.transcribe(str(path), language=lang, vad_filter=True)
    log(f"Language: {info.language}. Transcribing...")
    return segments


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("source")
    ap.add_argument("--model", default="small")
    ap.add_argument("--lang", default=None, help="language code, e.g. en (default: auto-detect)")
    ap.add_argument("--json", action="store_true")
    ap.add_argument("--whisper", action="store_true")
    args = ap.parse_args()

    is_url = args.source.startswith(("http://", "https://"))
    title, author, segs = "", "", None

    with tempfile.TemporaryDirectory() as tmp:
        if is_url:
            if not args.whisper:
                log("Looking for YouTube captions...")
                try:
                    info, text = fetch_captions(args.source, tmp)
                    title, author = info.get("title", ""), info.get("uploader", "")
                    if text:
                        return emit(args, title, author, text, "captions", None)
                    log("No captions found; falling back to Whisper.")
                except Exception as e:  # noqa: BLE001
                    log(f"Caption lookup failed ({e}); falling back to Whisper.")
            log("Downloading audio...")
            info, path = download_audio(args.source, tmp)
            title, author = info.get("title", title), info.get("uploader", author)
            out_base = Path.cwd() / re.sub(r'[\\/:*?"<>|]', "_", (title or "video")[:80])
        else:
            path = Path(args.source)
            title = path.stem
            out_base = path.with_suffix("")

        segs = list(whisper_segments(path, args.model, args.lang))

    text = " ".join(s.text.strip() for s in segs)
    return emit(args, title, author, text, "whisper", (segs, out_base))


def emit(args, title, author, text, source, whisper_data):
    if not text.strip():
        log("No speech was detected in this video, so there is nothing to transcribe.")
        return 2
    if args.json:
        print(json.dumps({"title": title, "author": author, "transcript": text, "source": source}, ensure_ascii=False))
        return 0

    out_base = whisper_data[1] if whisper_data else Path.cwd() / re.sub(r'[\\/:*?"<>|]', "_", (title or "video")[:80])
    Path(f"{out_base}.txt").write_text(text if not whisper_data else "\n".join(s.text.strip() for s in whisper_data[0]), encoding="utf-8")
    if whisper_data:
        srt = [f"{i}\n{fmt_ts(s.start)} --> {fmt_ts(s.end)}\n{s.text.strip()}\n" for i, s in enumerate(whisper_data[0], 1)]
        Path(f"{out_base}.srt").write_text("\n".join(srt), encoding="utf-8")
        print(f"Saved: {out_base}.txt and {out_base}.srt")
    else:
        print(f"Saved (from YouTube captions): {out_base}.txt")
    return 0


if __name__ == "__main__":
    sys.exit(main())
