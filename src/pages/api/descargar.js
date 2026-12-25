import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

export const prerender = false;

const permitidos = /(^|\.)(youtube\.com|youtu\.be|tiktok\.com|instagram\.com)$/;

function ejecutar(args) {
  return new Promise((resolve) => {
    const p = spawn('powershell.exe', args, { stdio: 'inherit', windowsHide: true });
    const limite = setTimeout(() => spawn('taskkill', ['/pid', String(p.pid), '/t', '/f']), 10 * 60 * 1000);
    p.on('error', resolve);
    p.on('close', () => { clearTimeout(limite); resolve(); });
  });
}

export async function POST({ request }) {
  if (!request.headers.get('content-type')?.includes('application/json'))
    return Response.json({ error: 'Petición no válida.' }, { status: 415 });

  let url, audio;
  try {
    const datos = await request.json();
    url = new URL(datos.url.trim());
    audio = datos.audio === true;
  } catch {
    return Response.json({ error: 'Ese enlace no es válido.' }, { status: 400 });
  }
  if (!['http:', 'https:'].includes(url.protocol) || !permitidos.test(url.hostname))
    return Response.json({ error: 'Usa un enlace de YouTube, TikTok o Instagram.' }, { status: 400 });

  const id = randomUUID();
  const carpeta = path.join(tmpdir(), 'descargas-web', id);
  await mkdir(carpeta, { recursive: true });

  const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.resolve('descargar.ps1'),
    '-Url', url.href, '-Destino', carpeta];
  if (audio) args.push('-SoloAudio');
  if (process.env.NAVEGADOR) args.push('-Navegador', process.env.NAVEGADOR);
  await ejecutar(args);

  const archivos = (await readdir(carpeta, { recursive: true, withFileTypes: true }))
    .filter((e) => e.isFile() && !e.name.endsWith('.part'))
    .map((e) => e.name);

  if (!archivos.length)
    return Response.json({ error: 'No se pudo descargar. Mira el error en la terminal del PC.' }, { status: 502 });

  return Response.json({ id, archivos });
}
