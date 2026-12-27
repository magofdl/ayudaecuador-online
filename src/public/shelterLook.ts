import { Building2, Church, HeartPulse, House, School, Shield, Store, Volleyball, type LucideIcon } from 'lucide-react';

/** El tipo de edificio se reconoce antes que su nombre. */
const KINDS: [test: RegExp, icon: LucideIcon, label: string][] = [
  [/escuela|unidad educativa|colegio|universidad|puce|academia|pedag/i, School, 'Escuela'],
  [/iglesia|parroquial|catequesis/i, Church, 'Iglesia'],
  [/coliseo|deportiv|polifuncional/i, Volleyball, 'Coliseo'],
  [/cami\b|m[eé]dico|hospital/i, HeartPulse, 'Centro de salud'],
  [/mercado/i, Store, 'Mercado'],
  [/\bupc\b|polic[ií]a/i, Shield, 'Policía'],
  [/\bsede\b|edificio|municipal\b|plan habitacional/i, Building2, 'Edificio'],
];

export function shelterKind(title: string): { icon: LucideIcon; label: string } {
  const [, icon, label] = KINDS.find(([test]) => test.test(title)) ?? [null, House, 'Albergue'];
  return { icon, label };
}

/** «Albergue en la Escuela La Inmaculada» → «Escuela La Inmaculada». Sin un lugar con nombre se deja el título; «Refugio San José» ya es un nombre. */
export function shelterName(title: string): string {
  const name = title.replace(/^(?:(?:albergue|alojamiento temporal)(?: municipal| temporal)?\s+(?:en\s+(?:(?:el|la|los|las)\s+)?)?|refugio\s+en\s+(?:(?:el|la|los|las)\s+)?)/i, '');
  const enough = /^(?:de|del)\s/i.test(name) || name.length < 4 ? title : name;
  return enough.charAt(0).toUpperCase() + enough.slice(1);
}
