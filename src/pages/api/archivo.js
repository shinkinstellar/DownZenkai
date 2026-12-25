import { createReadStream } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';

export const prerender = false;

export async function GET({ url }) {
  const id = url.searchParams.get('id') ?? '';
  const nombre = url.searchParams.get('nombre');
  if (!/^[0-9a-f-]{36}$/.test(id)) return new Response('No encontrado', { status: 404 });

  const carpeta = path.join(tmpdir(), 'descargas-web', id);
  const lista = await readdir(carpeta, { recursive: true, withFileTypes: true }).catch(() => []);
  const entrada = lista.find((e) => e.isFile() && e.name === nombre);
  if (!entrada) return new Response('No encontrado', { status: 404 });

  const ruta = path.join(entrada.parentPath, entrada.name);
  const { size } = await stat(ruta);
  return new Response(Readable.toWeb(createReadStream(ruta)), {
    headers: {
      'Content-Type': 'application/octet-stream',
      'Content-Length': String(size),
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(entrada.name)}`,
    },
  });
}
