import { CITIES } from '../data/ecuadorCities';

/** Un trozo de texto de la página, con su lugar. `y` crece hacia abajo. */
export interface Piece { x: number; y: number; width: number; text: string }

export type ShelterStatus = 'abierto' | 'cerrado';

export interface BulletinShelter {
  /** Provincia y cantón como los escribe la web, o vacío si no se reconocen. */
  province: string;
  canton: string;
  /** Parroquia tal como la escribe el boletín. */
  parish: string;
  name: string;
  status: ShelterStatus;
  /** AAAA-MM-DD */
  opened: string;
  families: number | null;
  people: number | null;
  /** Página y número de fila en el boletín, para encontrarlo. */
  page: number;
  row: number;
}

export interface Bulletin {
  shelters: BulletinShelter[];
  /** Cuántos abiertos dice el propio boletín, para saber si se leyeron todos. */
  announced: number | null;
  /** Los renglones de «implementados»: están listos, aunque todavía no reciban a nadie. */
  ready: string[];
}

interface Line { y: number; pieces: Piece[]; text: string }

const plain = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const TYPE = /^(?:albergue|refugio)\s+temporal$/;
const DATE = /(\d{4})\s*-\s*(\d{2})\s*-\s*(\d{2})/;
/** Un nombre partido en dos renglones queda a menos de esta distancia de su fila. */
const WRAP = 9;

/** Une los trozos de un renglón. El PDF parte palabras: sin hueco entre dos trozos, son la misma. */
function join(pieces: Piece[]): string {
  let out = '';
  let end = Number.NaN;
  for (const p of pieces) {
    if (out && p.x - end > 0.8) out += ' ';
    out += p.text;
    end = p.x + p.width;
  }
  return out.replace(/\s+/g, ' ').trim();
}

function toLines(pieces: Piece[]): Line[] {
  const lines: Line[] = [];
  for (const piece of pieces.filter((p) => p.text.trim())) {
    const line = lines.find((l) => Math.abs(l.y - piece.y) < 2);
    if (line) line.pieces.push(piece);
    else lines.push({ y: piece.y, pieces: [piece], text: '' });
  }
  for (const line of lines) {
    line.pieces.sort((a, b) => a.x - b.x);
    line.text = join(line.pieces);
  }
  return lines.sort((a, b) => a.y - b.y);
}

const PROVINCES = [...new Set(CITIES.map((c) => c.province))];
const provinceOf = (text: string) => PROVINCES.find((p) => plain(text).startsWith(plain(p)))
  ?? (/^s(?:an)?to domingo/.test(plain(text)) ? PROVINCES.find((p) => plain(p).startsWith('santo domingo')) : undefined);

/** «Los Ríos Babahoyo Pimocha» → provincia, cantón y lo que queda, que es la parroquia. */
function readPlace(text: string): Pick<BulletinShelter, 'province' | 'canton' | 'parish'> {
  const province = provinceOf(text) ?? '';
  if (!province) return { province: '', canton: '', parish: text };
  const skip = plain(text).startsWith(plain(province)) ? plain(province) : 'sto domingo';
  let words = text.split(' ').slice(skip.split(' ').length);
  const cantons = [...new Set(CITIES.filter((c) => c.province === province).map((c) => c.canton))]
    .sort((a, b) => b.length - a.length);
  const canton = cantons.find((c) => `${plain(words.join(' '))} `.startsWith(`${plain(c)} `)) ?? '';
  if (canton) words = words.slice(plain(canton).split(' ').length);
  const parish = words.join(' ').replace(/\s*\(?cabecera cantonal\)?/i, '').replace(/\s*\(cab\.?.*$/i, '').trim();
  return { province, canton, parish };
}

const count = (text: string | undefined) => (text && /^\d+$/.test(text) ? Number(text) : null);

/** Lee la tabla de alojamientos temporales de un informe de situación. No adivina: lo que no se lee queda vacío. */
export function readBulletin(pages: Piece[][]): Bulletin {
  const shelters: BulletinShelter[] = [];
  const ready: string[] = [];
  let status: ShelterStatus | 'listo' | null = null;
  let announced: number | null = null;

  for (const [index, pieces] of pages.entries()) {
    const lines = toLines(pieces);
    const rows: { y: number; from: number; to: number; row: BulletinShelter; name: { y: number; text: string }[] }[] = [];
    const loose: Line[] = [];
    for (const line of lines) {
      const text = plain(line.text);
      const title = /alojamientos temporales (abiertos|cerrados|implementados)$/.exec(text);
      if (title) {
        status = title[1] === 'abiertos' ? 'abierto' : title[1] === 'cerrados' ? 'cerrado' : 'listo';
        continue;
      }
      if (/^\d+ asistencia humanitaria/.test(text)) status = null;
      const total = /se han activado ([\d ]+?) alojamientos temporales/.exec(text);
      if (total) announced = Number(total[1].replaceAll(' ', ''));
      if (status === 'listo') ready.push(text);
      if (!status || status === 'listo') continue;

      const at = line.pieces.findIndex((p, i) => TYPE.test(plain(p.text)) || TYPE.test(plain(join(line.pieces.slice(i, i + 3)))));
      const date = DATE.exec(line.text);
      if (/^(?:no provincia|fuente )/.test(text)) continue;
      if (at < 1 || !date || !/^\d+\b/.test(line.text)) {
        loose.push(line);
        continue;
      }
      let typeEnd = at;
      while (!TYPE.test(plain(join(line.pieces.slice(at, typeEnd + 1))))) typeEnd += 1;
      const rest = line.pieces.slice(typeEnd + 1);
      const dateAt = rest.findIndex((_, i) => DATE.test(join(rest.slice(i))) && !DATE.test(join(rest.slice(i + 1))));
      const firstDate = rest.findIndex((p) => /^2\d{3}\b|^20/.test(p.text.trim()));
      const nameEnd = firstDate >= 0 ? firstDate : dateAt;
      const [families, people] = line.text.slice(date.index + date[0].length).trim().split(' ');
      rows.push({
        y: line.y,
        from: line.pieces[at].x,
        to: rest[nameEnd]?.x ?? Infinity,
        name: nameEnd > 0 ? [{ y: line.y, text: join(rest.slice(0, nameEnd)) }] : [],
        row: {
          ...readPlace(join(line.pieces.slice(0, at)).replace(/^\d+\s*/, '')),
          name: '', status, opened: `${date[1]}-${date[2]}-${date[3]}`,
          families: status === 'abierto' ? count(families) : null,
          people: status === 'abierto' ? count(people) : null,
          page: index + 1, row: Number(/^\d+/.exec(line.text)![0]),
        },
      });
    }
    for (const line of loose) {
      const near = rows.reduce<(typeof rows)[number] | null>((best, r) => (!best || Math.abs(r.y - line.y) < Math.abs(best.y - line.y) ? r : best), null);
      if (!near || Math.abs(near.y - line.y) > WRAP) continue;
      const text = join(line.pieces.filter((p) => p.x > near.from + 1 && p.x < near.to - 1));
      if (text) near.name.push({ y: line.y, text });
    }
    for (const { row, name } of rows) {
      shelters.push({ ...row, name: name.sort((a, b) => a.y - b.y).map((n) => n.text).join(' ').replace(/[."\s]+$/, '').replace(/\s*"\s*/g, ' ').replace(/\s*-\s+/g, ' - ').trim() });
    }
  }
  return { shelters, announced, ready };
}

export interface Published { id: string; title: string; address_or_ref: string | null; province: string; city: string; operational_status: string }

const NOISE = new Set('albergue refugio temporal municipal en de del la las el los y san santa unidad educativa escuela basica educacion casa comunal coliseo iglesia sede barrial antigua centro sala'.split(' '));
/** El cantón de una ciudad: el registro puede decir «Bahía de Caráquez» y el boletín, «Sucre». */
const cantonOf = (city: string, province: string) =>
  plain(CITIES.find((c) => plain(c.city) === plain(city) && plain(c.province) === plain(province))?.canton ?? city);

/**
 * El registro publicado que parece ser el mismo lugar: misma provincia y las palabras propias del nombre.
 * Solo sugiere. Quien revisa ve los dos nombres y decide.
 */
export function findPublished(shelter: BulletinShelter, published: Published[]): Published | null {
  const all = plain(shelter.name).split(' ');
  const place = new Set(plain(`${shelter.canton} ${shelter.parish}`).split(' '));
  const own = all.filter((w) => w.length > 2 && !NOISE.has(w) && !place.has(w));
  const name = own.length ? own : all;
  let best: { item: Published; score: number; exact: number } | null = null;
  for (const item of published) {
    if (plain(item.province) !== plain(shelter.province)) continue;
    const text = ` ${plain(`${item.title} ${item.address_or_ref ?? ''}`)} `;
    const score = name.filter((w) => text.includes(` ${w} `)).length / name.length;
    const near = !shelter.canton || cantonOf(item.city, item.province) === plain(shelter.canton);
    // Con dos parecidos («CAMI Pascuales» y «CAMI 29 y Oriente») decide el nombre completo, con su parroquia
    const exact = all.filter((w) => text.includes(` ${w} `)).length;
    if (score >= (near ? 0.5 : 1) && (!best || score > best.score || (score === best.score && exact > best.exact))) best = { item, score, exact };
  }
  return best?.item ?? null;
}

export interface Comparison {
  /** Abiertos en el boletín que no están en la web. */
  missing: BulletinShelter[];
  /** Cerrados en el boletín que la web muestra activos. */
  closed: { shelter: BulletinShelter; item: Published }[];
  /** Abiertos que ya están. */
  same: number;
}

export function compare({ shelters, ready }: Pick<Bulletin, 'shelters' | 'ready'>, published: Published[]): Comparison {
  // Se busca también entre los cerrados: si no, uno ya cerrado se confundiría con otro parecido que sigue abierto
  const isActive = (i: Published | null) => i !== null && i.operational_status !== 'cerrado_temporal';
  const all = [...published].sort((a, b) => Number(isActive(b)) - Number(isActive(a)));
  const open = shelters.filter((s) => s.status === 'abierto').map((shelter) => {
    const item = findPublished(shelter, all);
    return { shelter, item: isActive(item) ? item : null };
  });
  const still = new Set(open.map((o) => o.item?.id));
  return {
    missing: open.filter((o) => !o.item).map((o) => o.shelter),
    // Un lugar puede cerrar y volver a abrir o quedar listo otra vez: si está en esas tablas, no se da por cerrado
    closed: shelters.filter((s) => s.status === 'cerrado' && !ready.some((line) => line.includes(plain(s.name)))).flatMap((shelter) => {
      const item = findPublished(shelter, all);
      return item && isActive(item) && !still.has(item.id) ? [{ shelter, item }] : [];
    }),
    same: open.filter((o) => o.item).length,
  };
}

/** El texto que llega a la cola. Dice de dónde sale, para que quien revisa lo compare con el boletín. */
export function describeShelter(s: BulletinShelter): string {
  const people = s.people === null ? '' : ` Acogía a ${s.people} personas${s.families === null ? '' : ` de ${s.families} familias`}.`;
  return `Albergue: ${s.name}\nAbierto desde el ${s.opened}, según el boletín.${people}`;
}
