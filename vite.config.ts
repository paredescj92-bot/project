import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath, URL } from 'node:url';
import { spawn } from 'node:child_process';

const SCRIPT = fileURLToPath(new URL('./scripts/transcribe.py', import.meta.url));
const YT_HOSTS = /^(www\.|m\.|music\.)?(youtube\.com|youtu\.be)$/i;

/**
 * Dev-only endpoint: POST /api/transcribe {url} -> {title, author, transcript, source}.
 * Runs scripts/transcribe.py (YouTube captions first, local Whisper as fallback).
 * Requires Python + `pip install faster-whisper yt-dlp imageio-ffmpeg "av>=14,<16"`.
 */
function transcribeApi(): Plugin {
  return {
    name: 'transcribe-api',
    configureServer(server) {
      server.middlewares.use('/api/transcribe', (req, res) => {
        const send = (status: number, body: unknown) => {
          res.statusCode = status;
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify(body));
        };
        if (req.method !== 'POST') return send(405, { error: 'Use POST.' });

        let raw = '';
        req.on('data', (c) => {
          raw += c;
          if (raw.length > 10_000) req.destroy();
        });
        req.on('end', () => {
          let url = '';
          try {
            url = String(JSON.parse(raw).url ?? '').trim();
            const u = new URL(url);
            if (!/^https?:$/.test(u.protocol) || !YT_HOSTS.test(u.hostname)) throw new Error('bad host');
          } catch {
            return send(400, { error: 'That does not look like a valid YouTube link.' });
          }

          const py = spawn(process.env.PYTHON || 'python', [SCRIPT, url, '--json'], {
            env: { ...process.env, PYTHONIOENCODING: 'utf-8', HF_HUB_DISABLE_SYMLINKS_WARNING: '1' },
          });
          let out = '';
          let err = '';
          py.stdout.on('data', (d) => (out += d));
          py.stderr.on('data', (d) => (err += d));
          // Stop the job if the browser gives up (tab closed / navigated away).
          res.on('close', () => {
            if (py.exitCode === null) py.kill();
          });
          py.on('error', () => send(500, { error: 'Python was not found. Install Python or set the PYTHON env var.' }));
          py.on('close', (code) => {
            if (res.writableEnded) return;
            if (code !== 0) {
              const last = err.trim().split('\n').pop() || 'Transcription failed.';
              return send(500, { error: last.slice(0, 300) });
            }
            try {
              send(200, JSON.parse(out.trim().split('\n').pop() || '{}'));
            } catch {
              send(500, { error: 'Transcription produced no readable output.' });
            }
          });
        });
      });
    },
  };
}

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), transcribeApi()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  optimizeDeps: {
    exclude: ['lucide-react'],
  },
});
