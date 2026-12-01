/**
 * Genera miniaturas ligeras (WebP, 160 px) de la primera imagen de cada
 * ejercicio en public/thumbs/<id>.webp.
 *
 * Por qué: las imágenes originales pesan 35–85 KB y la lista de ejercicios
 * muestra 40 a la vez (~2,5 MB desde GitHub). Las miniaturas pesan ~3 KB y se
 * sirven desde el mismo sitio que la app, así que la lista carga al instante.
 * Las imágenes grandes siguen usándose en el detalle de cada ejercicio.
 *
 * Uso: npm run make-thumbs   (solo hace falta al actualizar la base de ejercicios;
 * las miniaturas que ya existen no se vuelven a descargar)
 */
import { mkdir, readFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const BASE = 'https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises/';
const OUT = new URL('../public/thumbs/', import.meta.url);
const SIZE = 160; // se muestran a 48–64 px; 160 px se ve nítido en pantallas de alta densidad

const exercises = JSON.parse(await readFile(new URL('../src/data/exercises.json', import.meta.url), 'utf8'));
await mkdir(OUT, { recursive: true });

const todo = exercises.filter((e) => e.images.length > 0);
let next = 0, made = 0, skipped = 0, failed = 0;

async function worker() {
  while (next < todo.length) {
    const e = todo[next++];
    const file = fileURLToPath(new URL(`${e.id}.webp`, OUT));
    try {
      await access(file);
      skipped++;
      continue;
    } catch { /* no existe: se genera */ }
    try {
      const res = await fetch(BASE + e.images[0]);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const input = Buffer.from(await res.arrayBuffer());
      await sharp(input)
        .resize(SIZE, SIZE, { fit: 'cover', position: 'attention' })
        .webp({ quality: 62 })
        .toFile(file);
      made++;
    } catch (err) {
      failed++;
      console.warn(`✗ ${e.id}: ${err.message}`);
    }
    const done = made + skipped + failed;
    if (done % 100 === 0) console.log(`${done}/${todo.length}`);
  }
}

await Promise.all(Array.from({ length: 8 }, worker));
console.log(`Miniaturas: ${made} nuevas, ${skipped} ya existían, ${failed} fallidas.`);
