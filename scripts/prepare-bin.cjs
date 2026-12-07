const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { pipeline } = require('node:stream/promises');
const extract = require('extract-zip');

const binDir = path.resolve(__dirname, '..', 'bin');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'owav-tools-'));

async function download(url, destination) {
  const response = await fetch(url, { redirect: 'follow' });
  if (!response.ok || !response.body) throw new Error(`Descarga fallida (${response.status}): ${url}`);
  await pipeline(response.body, fs.createWriteStream(destination));
}

async function main() {
  if (process.platform !== 'win32' || process.arch !== 'x64') {
    throw new Error('La preparación automática de herramientas está configurada para Windows x64.');
  }
  fs.mkdirSync(binDir, { recursive: true });
  const ytdlp = path.join(binDir, 'yt-dlp.exe');
  const ffmpeg = path.join(binDir, 'ffmpeg.exe');
  const ffprobe = path.join(binDir, 'ffprobe.exe');

  if (!fs.existsSync(ytdlp)) {
    console.log('Descargando yt-dlp…');
    await download('https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe', ytdlp);
  }
  if (!fs.existsSync(ffmpeg) || !fs.existsSync(ffprobe)) {
    console.log('Descargando FFmpeg…');
    const archive = path.join(tempDir, 'ffmpeg.zip');
    await download('https://www.gyan.dev/ffmpeg/builds/ffmpeg-release-essentials.zip', archive);
    const extracted = path.join(tempDir, 'ffmpeg');
    await extract(archive, { dir: extracted });
    const ffmpegSource = path.join(extracted, 'bin', 'ffmpeg.exe');
    const ffprobeSource = path.join(extracted, 'bin', 'ffprobe.exe');
    const find = (root, name) => {
      for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
        const item = path.join(root, entry.name);
        if (entry.isDirectory()) { const found = find(item, name); if (found) return found; }
        else if (entry.name.toLowerCase() === name) return item;
      }
    };
    fs.copyFileSync(fs.existsSync(ffmpegSource) ? ffmpegSource : find(extracted, 'ffmpeg.exe'), ffmpeg);
    fs.copyFileSync(fs.existsSync(ffprobeSource) ? ffprobeSource : find(extracted, 'ffprobe.exe'), ffprobe);
  }
  console.log('Herramientas listas en bin/.');
}

main().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => fs.rmSync(tempDir, { recursive: true, force: true }));
