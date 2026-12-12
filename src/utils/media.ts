/**
 * Les pistes gardent leur `src` en file:// (c'est leur id et la clé du cache).
 * Pour la lecture, le renderer passe par le protocole media:// du processus
 * principal, qui ne sert que les fichiers du dossier musique.
 */
export function toMediaUrl(src: string): string {
  if (!src.startsWith('file://')) return src; // blob:, data:… inchangés
  return `media://local/${encodeURIComponent(src.slice('file://'.length))}`;
}
