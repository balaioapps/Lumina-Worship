import type { Song } from '../types/worship';

/**
 * The app ships with an empty song library so each church builds or downloads
 * only the repertoire it uses.
 */
export const DEFAULT_SONGS: Song[] = [];

/**
 * Legacy built-in song IDs removed so existing local browser libraries are
 * migrated cleanly once without affecting user-created or downloaded songs.
 */
export const LEGACY_DEFAULT_SONG_IDS = new Set([
  'song-ele-entrou-em-casa',
  'song-santo-santo-santo',
  'song-grandioso-es-tu',
  'song-porque-ele-vive',
  'song-castelo-forte',
  'song-teu-amor-nao-falha',
]);
