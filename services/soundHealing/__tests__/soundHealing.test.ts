import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  DEFAULT_SOUND_PLAYLISTS,
  VALID_SOUND_PLAYLIST_IDS,
} from '../../../constants/soundHealingData';
import {
  buildSoundCatalogueSnapshot,
  checkAudioStreamReachable,
  OFFLINE_PLAYBACK_ERROR_MESSAGE,
  SoundCatalogueBackend,
  SoundHealingService,
} from '../../soundHealingService';
import { SoundPlaylistMetadata, SoundTrackRecord } from '../../../types/soundHealing';

const sampleTracks: SoundTrackRecord[] = [
  {
    id: 'chittodvega-soft-stream',
    title: 'Gentle Trickling Stream',
    artist: 'Ksd5',
    description: 'Soft natural stream water for calm listening.',
    playlistId: 'chittodvega',
    storagePath: 'sound_healing/chittodvega/chittodvega-soft-stream.mp3',
    audioUrl: 'https://firebasestorage.googleapis.com/v0/b/demo/o/chittodvega-soft-stream.mp3?alt=media&token=abc',
    durationSeconds: 31,
    durationLabel: '0:31',
    format: 'audio/mpeg',
    fileSizeBytes: 372000,
    trackOrder: 1,
    moodTag: 'Water',
    icon: '💧',
    sourceUrl: 'https://commons.wikimedia.org/wiki/File:Swale.ogg',
    licenseType: 'CC0',
    attribution: 'Ksd5 (CC0, Wikimedia Commons)',
    commercialRedistributionVerified: true,
    publicationStatus: 'published',
  },
  {
    id: 'ati-jagaran-draft-hidden',
    title: 'Unpublished Draft Track',
    artist: 'Test',
    description: 'Should never appear.',
    playlistId: 'ati_jagaran',
    storagePath: 'sound_healing/ati_jagaran/draft.mp3',
    audioUrl: 'https://firebasestorage.googleapis.com/v0/b/demo/o/draft.mp3?alt=media&token=xyz',
    durationSeconds: 60,
    durationLabel: '1:00',
    format: 'audio/mpeg',
    fileSizeBytes: 500000,
    trackOrder: 1,
    moodTag: 'Rest',
    icon: '🌙',
    sourceUrl: 'https://example.com',
    licenseType: 'CC0',
    attribution: 'Test',
    commercialRedistributionVerified: true,
    publicationStatus: 'draft',
  },
  {
    id: 'invalid-non-https-track',
    title: 'Insecure HTTP Track',
    artist: 'Test',
    description: 'Must be filtered out.',
    playlistId: 'vishada',
    storagePath: 'sound_healing/vishada/bad.mp3',
    audioUrl: 'http://insecure.example.com/bad.mp3',
    durationSeconds: 45,
    durationLabel: '0:45',
    format: 'audio/mpeg',
    fileSizeBytes: 100000,
    trackOrder: 1,
    moodTag: 'Warmth',
    icon: '🌅',
    sourceUrl: 'https://example.com',
    licenseType: 'CC0',
    attribution: 'Test',
    commercialRedistributionVerified: true,
    publicationStatus: 'published',
  },
];

function createMockBackend(initial?: { playlists?: SoundPlaylistMetadata[]; tracks?: SoundTrackRecord[]; fail?: boolean }) {
  let cache: string | null = null;
  let shouldFail = Boolean(initial?.fail);
  let playlists = initial?.playlists ?? DEFAULT_SOUND_PLAYLISTS;
  let tracks = initial?.tracks ?? sampleTracks;

  const backend: SoundCatalogueBackend = {
    async getCache() { return cache; },
    async setCache(v) { cache = v; },
    async fetchPublishedPlaylists() {
      if (shouldFail) throw new Error('Network unavailable');
      return playlists;
    },
    async fetchPublishedTracks() {
      if (shouldFail) throw new Error('Network unavailable');
      return tracks;
    },
  };

  return {
    backend,
    setFail(v: boolean) { shouldFail = v; },
    setTracks(next: SoundTrackRecord[]) { tracks = next; },
  };
}

let passed = 0;
let failed = 0;

async function test(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    passed++;
    console.log(`  PASS  ${name}`);
  } catch (err: any) {
    failed++;
    console.error(`  FAIL  ${name}\n        ${err?.message || err}`);
  }
}

(async () => {
  console.log('\n=== Sound Healing (7 Playlists & Firebase Migration) Test Suite ===\n');

  await test('1. All seven required playlists are defined with exact IDs and neutral copy', () => {
    assert.deepEqual(VALID_SOUND_PLAYLIST_IDS, [
      'chittodvega',
      'vishada',
      'anavasthitatva',
      'ati_jagaran',
      'krodha_prakopa',
      'samskara_udbodhana',
      'indriya_pratighata',
    ]);
    assert.equal(DEFAULT_SOUND_PLAYLISTS.length, 7);

    const forbiddenMedical = /\b(cure(s|d)?|treat(s|ment)?|diagnos|insomnia|depression|psychiatric|vagus nerve|528\s*hz|639\s*hz|432\s*hz|delta sleep)\b/i;
    for (const pl of DEFAULT_SOUND_PLAYLISTS) {
      assert.ok(!forbiddenMedical.test(pl.description), `Clinical claim in ${pl.id}: ${pl.description}`);
      assert.ok(!forbiddenMedical.test(pl.subtitle), `Clinical claim in ${pl.id} subtitle: ${pl.subtitle}`);
      assert.ok(!forbiddenMedical.test(pl.themeNote), `Clinical claim in ${pl.id} themeNote: ${pl.themeNote}`);
    }
  });

  await test('2. Draft and non-HTTPS tracks are strictly excluded from catalogue snapshot', () => {
    const snap = buildSoundCatalogueSnapshot(DEFAULT_SOUND_PLAYLISTS, sampleTracks, {
      syncedAt: new Date().toISOString(),
      isOffline: false,
      fromCache: false,
    });
    assert.equal(snap.allTracks.length, 1);
    assert.equal(snap.allTracks[0].id, 'chittodvega-soft-stream');
    assert.equal(snap.tracksByPlaylist.ati_jagaran.length, 0);
    assert.equal(snap.tracksByPlaylist.vishada.length, 0);
  });

  await test('3. Offline catalogue preserves all 7 playlist names and cached track metadata', async () => {
    const mock = createMockBackend({ fail: false });
    const svc = new SoundHealingService(mock.backend);

    // Online sync caches metadata
    const online = await svc.refreshCatalogue({ force: true });
    assert.equal(online.isOffline, false);
    assert.equal(online.categories.length, 7);
    assert.equal(online.tracksByPlaylist.chittodvega.length, 1);

    // Go offline -> cached playlist names, titles, and artists stay visible
    mock.setFail(true);
    const offline = await svc.refreshCatalogue({ force: true });
    assert.equal(offline.isOffline, true);
    assert.equal(offline.fromCache, true);
    assert.equal(offline.categories.length, 7);
    assert.equal(offline.tracksByPlaylist.chittodvega[0].title, 'Gentle Trickling Stream');
    assert.equal(offline.tracksByPlaylist.chittodvega[0].artist, 'Ksd5');

    // Reconnect -> metadata refreshes automatically
    mock.setFail(false);
    mock.setTracks([
      ...sampleTracks,
      {
        ...sampleTracks[0],
        id: 'vishada-dawn-chorus',
        playlistId: 'vishada',
        title: 'Early Dawn Birdsong',
        artist: 'Silas S. Brown',
      },
    ]);
    const reconnected = await svc.refreshCatalogue({ force: true });
    assert.equal(reconnected.isOffline, false);
    assert.equal(reconnected.tracksByPlaylist.vishada.length, 1);
    assert.equal(reconnected.tracksByPlaylist.vishada[0].title, 'Early Dawn Birdsong');
  });

  await test('4. Offline playback reachability check rejects cleanly with exact network error', async () => {
    const originalFetch = globalThis.fetch;
    globalThis.fetch = async () => { throw new Error('Network request failed'); };
    try {
      const check = await checkAudioStreamReachable('https://firebasestorage.googleapis.com/v0/b/demo/o/test.mp3?alt=media');
      assert.equal(check.reachable, false);
      assert.equal(check.reason, OFFLINE_PLAYBACK_ERROR_MESSAGE);
    } finally {
      globalThis.fetch = originalFetch;
    }

    const emptyCheck = await checkAudioStreamReachable(undefined);
    assert.equal(emptyCheck.reachable, false);
  });

  await test('5. Zero bundled Sound Healing MP3 require() references remain in source code', () => {
    const filesToCheck = [
      '../../../constants/soundHealingData.ts',
      '../../../components/sound-healing/SoundPlayer.tsx',
      '../../../app/(tabs)/sound-healing.tsx',
      '../../../app/sound-healing/category/[categoryId].tsx',
      '../../../components/home/SoundRail.tsx',
    ];
    for (const rel of filesToCheck) {
      const src = fs.readFileSync(path.resolve(__dirname, rel), 'utf8');
      assert.ok(!/require\([^)]*\.mp3['"]?\)/.test(src), `Bundled MP3 require() still found in ${rel}`);
    }
  });

  await test('6. Unrelated assets (collection MP3s & sound-healing PNGs) are preserved', () => {
    const collectionDir = path.resolve(__dirname, '../../../assets/audio/collection');
    const imagesDir = path.resolve(__dirname, '../../../assets/images/sound-healing');
    assert.ok(fs.existsSync(collectionDir), 'assets/audio/collection must be preserved');
    assert.ok(fs.existsSync(path.join(imagesDir, 'healing-vibes.png')));
    assert.ok(fs.existsSync(path.join(imagesDir, 'ancient-music.png')));
    assert.ok(fs.existsSync(path.join(imagesDir, 'nature-therapy.png')));
  });

  await test('7. Security rules allow published read & sound_healing Storage read, admin-only writes', () => {
    const fsRules = fs.readFileSync(path.resolve(__dirname, '../../../firestore.rules'), 'utf8');
    const stRules = fs.readFileSync(path.resolve(__dirname, '../../../storage.rules'), 'utf8');
    assert.ok(fsRules.includes('match /sound_healing_playlists/{playlistId}'));
    assert.ok(fsRules.includes('match /sound_healing_tracks/{trackId}'));
    assert.ok(stRules.includes('match /sound_healing/{allPaths=**}'));
    assert.ok(stRules.includes('isAdmin() && isValidSoundHealingAudio()'));
  });

  console.log(`\n=== SUMMARY: ${passed}/${passed + failed} passed ===\n`);
  if (failed > 0) process.exitCode = 1;
})();
