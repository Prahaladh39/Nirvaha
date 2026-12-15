#!/usr/bin/env node
/* global __dirname */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { transform } = require('sucrase');

const NIRVAHA_ROOT = path.resolve(__dirname, '../../..');

const sessionsStore = new Map();
const posesStore = new Map();
const setsStore = new Map();
const firestoreWriteLog = [];
let nextAutoId = 1;

function getStoreForCollection(name) {
  if (name === 'yoga_poses') return posesStore;
  if (name === 'yoga_sets') return setsStore;
  if (name === 'yoga_sessions') return sessionsStore;
  return new Map();
}

const firestoreStub = {
  documentId: () => '__name__',
  collection: (_db, name) => ({ __type: 'col', name }),
  doc: (_dbOrCol, maybeName, maybeId) => {
    if (maybeName && maybeId) {
      return { __type: 'doc', collection: maybeName, id: maybeId };
    }
    if (_dbOrCol && _dbOrCol.__type === 'col') {
      const id = `sess_${nextAutoId++}`;
      return { __type: 'doc', collection: _dbOrCol.name, id };
    }
    return { __type: 'doc', collection: maybeName || 'unknown', id: maybeId || `id_${nextAutoId++}` };
  },
  where: (field, op, val) => ({ __type: 'where', field, op, val }),
  limit: (n) => ({ __type: 'limit', n }),
  query: (colRef, ...constraints) => ({ __type: 'query', colRef, constraints }),
  getDoc: async (docRef) => {
    const store = getStoreForCollection(docRef.collection);
    const data = store.get(docRef.id);
    return {
      id: docRef.id,
      exists: () => Boolean(data),
      data: () => (data ? JSON.parse(JSON.stringify(data)) : undefined),
    };
  },
  getDocs: async (queryRef) => {
    const colName = queryRef.colRef ? queryRef.colRef.name : queryRef.name;
    const store = getStoreForCollection(colName);
    const constraints = queryRef.constraints || [];
    const limitConstraint = constraints.find((c) => c.__type === 'limit');
    const wheres = constraints.filter((c) => c.__type === 'where');

    let matched = [];
    for (const [id, data] of store.entries()) {
      const ok = wheres.every((w) => {
        const val = w.field === '__name__' ? id : data[w.field];
        if (w.op === '==') return val === w.val;
        if (w.op === 'in') return Array.isArray(w.val) && w.val.includes(val);
        return true;
      });
      if (ok) {
        matched.push({
          id,
          data: () => JSON.parse(JSON.stringify(data)),
        });
      }
    }

    if (limitConstraint) {
      matched = matched.slice(0, limitConstraint.n);
    }

    return {
      docs: matched,
      forEach: (cb) => matched.forEach(cb),
    };
  },
  setDoc: async (docRef, payload) => {
    firestoreWriteLog.push({ op: 'set', collection: docRef.collection, id: docRef.id });
    getStoreForCollection(docRef.collection).set(docRef.id, JSON.parse(JSON.stringify(payload)));
  },
  updateDoc: async (docRef, updates) => {
    firestoreWriteLog.push({ op: 'update', collection: docRef.collection, id: docRef.id, status: updates.status });
    const store = getStoreForCollection(docRef.collection);
    const prev = store.get(docRef.id) || {};
    store.set(docRef.id, { ...prev, ...JSON.parse(JSON.stringify(updates)) });
  },
};

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === 'firebase/firestore') {
    return firestoreStub;
  }
  if (request.endsWith('config/firebase') || request.endsWith('config/firebase.ts')) {
    return { app: {}, auth: { currentUser: null }, db: {} };
  }
  return originalLoad.call(this, request, parent, isMain);
};

require.extensions['.ts'] = function (mod, filename) {
  const src = fs.readFileSync(filename, 'utf8');
  const compiled = transform(src, {
    transforms: ['typescript', 'imports'],
    filePath: filename,
  }).code;
  return mod._compile(compiled, filename);
};

async function main() {
  const {
    calculateYogaSetTotalDuration,
    formatCountdownClock,
    formatYogaDuration,
  } = require(path.join(NIRVAHA_ROOT, 'types/yoga.ts'));
  const yogaService = require(path.join(NIRVAHA_ROOT, 'services/yogaService.ts'));
  const timer = require(path.join(NIRVAHA_ROOT, 'services/yogaPlayerTimer.ts'));
  const sessionService = require(path.join(NIRVAHA_ROOT, 'services/yogaSessionService.ts'));

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      passed += 1;
      console.log(`  PASS  ${name}`);
    } catch (err) {
      failed += 1;
      console.error(`  FAIL  ${name}\n        ${err.message}`);
    }
  }

  // Seed dynamic Firestore fixtures
  posesStore.set('pose-pub-1', {
    id: 'pose-pub-1',
    englishName: 'Mountain Pose',
    sanskritName: 'Tadasana',
    shortDescription: 'Grounding standing posture.',
    detailedInstructions: 'Stand tall with feet hip-width apart and soften shoulders.',
    difficulty: 'beginner',
    category: 'standing',
    durationSeconds: 30,
    breathingInstructions: 'Inhale tall, exhale rooted.',
    safetyNotes: 'Soften knees slightly if needed.',
    media: {
      imageUrl: 'https://storage.googleapis.com/demo/mountain.webp',
      storagePath: 'yoga/poses/mountain.webp',
      mediaType: 'image',
      mimeType: 'image/webp',
      fileName: 'mountain.webp',
      fileSizeBytes: 51200,
    },
    publicationStatus: 'published',
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
  });

  posesStore.set('pose-pub-2', {
    id: 'pose-pub-2',
    englishName: "Child's Pose",
    sanskritName: 'Balasana',
    shortDescription: 'Restorative floor posture.',
    detailedInstructions: 'Fold torso comfortably between thighs.',
    difficulty: 'beginner',
    category: 'restorative',
    durationSeconds: 45,
    breathingInstructions: 'Deep belly breaths.',
    safetyNotes: 'Support forehead with pillow if comfortable.',
    media: {
      imageUrl: 'https://storage.googleapis.com/demo/childs.gif',
      storagePath: 'yoga/poses/childs.gif',
      mediaType: 'gif',
      mimeType: 'image/gif',
      fileName: 'childs.gif',
      fileSizeBytes: 120000,
    },
    publicationStatus: 'published',
    createdAt: '2026-12-02T10:00:00.000Z',
    updatedAt: '2026-12-02T10:00:00.000Z',
  });

  posesStore.set('pose-draft', {
    id: 'pose-draft',
    englishName: 'Hidden Draft Pose',
    sanskritName: '',
    shortDescription: 'Unpublished test pose.',
    detailedInstructions: 'Should stay hidden from mobile.',
    difficulty: 'advanced',
    category: 'inversion',
    durationSeconds: 60,
    media: { imageUrl: 'https://storage.googleapis.com/demo/draft.webp', storagePath: '', mediaType: 'image', mimeType: 'image/webp', fileName: '', fileSizeBytes: 0 },
    publicationStatus: 'draft',
    createdAt: '2026-12-03T10:00:00.000Z',
    updatedAt: '2026-12-03T10:00:00.000Z',
  });

  setsStore.set('set-valid', {
    id: 'set-valid',
    name: 'Morning Grounding',
    description: 'Two-pose mindful gentle start.',
    purpose: 'Ground body and breath.',
    difficulty: 'beginner',
    coverMedia: { imageUrl: 'https://storage.googleapis.com/demo/set.webp', storagePath: '', mediaType: 'image', mimeType: 'image/webp', fileName: '', fileSizeBytes: 0 },
    preparationCountdownSeconds: 10,
    defaultRestSeconds: 5,
    preparationInstructions: 'Stand calmly on mat.',
    closingInstructions: 'Notice quiet steadiness.',
    poses: [
      { poseId: 'pose-pub-1', order: 0, durationSeconds: 30, restSecondsAfter: 5 },
      { poseId: 'pose-pub-2', order: 1, durationSeconds: 45, restSecondsAfter: 0 },
    ],
    poseCount: 2,
    totalDurationSeconds: 90,
    publicationStatus: 'published',
    createdAt: '2026-12-04T10:00:00.000Z',
    updatedAt: '2026-12-04T10:00:00.000Z',
  });

  setsStore.set('set-draft', {
    ...setsStore.get('set-valid'),
    id: 'set-draft',
    name: 'Private Draft Set',
    publicationStatus: 'draft',
  });

  setsStore.set('set-broken-pose', {
    ...setsStore.get('set-valid'),
    id: 'set-broken-pose',
    name: 'Set With Draft Pose',
    poses: [
      { poseId: 'pose-pub-1', order: 0, durationSeconds: 30, restSecondsAfter: 5 },
      { poseId: 'pose-draft', order: 1, durationSeconds: 45, restSecondsAfter: 0 },
    ],
  });

  console.log('\n=== Mobile Yoga Catalogue, Player & Session Verification ===\n');

  await test('Duration calculations and formatting helpers remain exact', async () => {
    assert.equal(
      calculateYogaSetTotalDuration(
        [
          { durationSeconds: 30, restSecondsAfter: 5 },
          { durationSeconds: 45, restSecondsAfter: 99 },
        ],
        10
      ),
      90
    );
    assert.equal(formatYogaDuration(90), '1 min 30 sec');
    assert.equal(formatCountdownClock(65), '01:05');
  });

  await test('Catalogue hides draft/unpublished poses & sets even under direct navigation', async () => {
    yogaService.invalidateYogaCache();
    const sets = await yogaService.fetchPublishedPracticeSets();
    assert.equal(sets.some((s) => s.id === 'set-draft'), false);
    assert.equal(sets.some((s) => s.id === 'set-valid'), true);

    const directDraftSet = await yogaService.fetchResolvedPracticeSet('set-draft');
    assert.equal(directDraftSet, null);

    const directDraftPose = await yogaService.fetchPublishedPoseById('pose-draft');
    assert.equal(directDraftPose, null);

    const poses = await yogaService.fetchPublishedYogaPoses({ category: 'restorative' });
    assert.equal(poses.length, 1);
    assert.equal(poses[0].id, 'pose-pub-2');
  });

  await test('Practice sets containing unpublished or deleted poses are blocked from starting', async () => {
    yogaService.invalidateYogaCache();
    const brokenResolved = await yogaService.fetchResolvedPracticeSet('set-broken-pose');
    assert.ok(brokenResolved);
    assert.equal(brokenResolved.isPlayable, false);
    assert.deepEqual(brokenResolved.unavailablePoseIds, ['pose-draft']);
    assert.equal(brokenResolved.items[1].pose, null);

    const validResolved = await yogaService.fetchResolvedPracticeSet('set-valid');
    assert.ok(validResolved);
    assert.equal(validResolved.isPlayable, true);
    assert.equal(validResolved.unavailablePoseIds.length, 0);
  });

  await test('Timestamp timer accurately handles prep -> pose -> rest -> pause -> backgrounding -> single completion', async () => {
    const cfg = {
      preparationSeconds: 10,
      steps: [
        { poseId: 'pose-pub-1', durationSeconds: 30, restSecondsAfter: 5 },
        { poseId: 'pose-pub-2', durationSeconds: 20, restSecondsAfter: 0 },
      ],
    };
    const t0 = 1_000_000;
    let state = timer.createInitialPlayerState(cfg);
    assert.equal(state.phase, 'prep');
    state = timer.startPlayer(state, t0);

    // 10s prep completes + 12s into pose 0 (remaining pose 0 = 18s)
    state = timer.advancePlayerIfElapsed(state, cfg, t0 + 22_000);
    assert.equal(state.phase, 'pose');
    assert.equal(state.currentPoseIndex, 0);
    let snap = timer.getPlayerSnapshot(state, cfg, t0 + 22_000);
    assert.equal(snap.remainingPhaseSeconds, 18);

    // Pause for 60 seconds — remaining time MUST remain frozen at 18s
    state = timer.pausePlayer(state, cfg, t0 + 22_000);
    snap = timer.getPlayerSnapshot(state, cfg, t0 + 82_000);
    assert.equal(snap.remainingPhaseSeconds, 18);
    assert.equal(state.status, 'paused');

    // Resume at t0 + 82_000; background jump +20s crosses end of pose 0 (18s left) + 2s into rest (5s total -> 3s left)
    state = timer.resumePlayer(state, t0 + 82_000);
    state = timer.advancePlayerIfElapsed(state, cfg, t0 + 102_000);
    assert.equal(state.phase, 'rest');
    assert.deepEqual(state.completedStepIndices, [0]);
    snap = timer.getPlayerSnapshot(state, cfg, t0 + 102_000);
    assert.equal(snap.remainingPhaseSeconds, 3);

    // Background jump +60s completes rest (3s) and pose 1 (20s), stopping safely once at 'completed'
    state = timer.advancePlayerIfElapsed(state, cfg, t0 + 162_000);
    assert.equal(state.status, 'completed');
    assert.deepEqual(state.completedStepIndices, [0, 1]);

    // Subsequent ticks do NOT change completed state
    const afterDoubleTick = timer.advancePlayerIfElapsed(state, cfg, t0 + 200_000);
    assert.equal(afterDoubleTick.status, 'completed');
    assert.deepEqual(afterDoubleTick.completedStepIndices, [0, 1]);
  });

  await test('Player controls support Restart, Previous, Next, and Skip without false completion', async () => {
    const cfg = {
      preparationSeconds: 0,
      steps: [
        { poseId: 'pose-pub-1', durationSeconds: 30, restSecondsAfter: 5 },
        { poseId: 'pose-pub-2', durationSeconds: 40, restSecondsAfter: 0 },
      ],
    };
    const t0 = 5_000_000;
    let state = timer.startPlayer(timer.createInitialPlayerState(cfg), t0);

    // Skip step 0 (markCompleted = false)
    state = timer.goToNextPose(state, cfg, t0 + 5000, false);
    assert.equal(state.currentPoseIndex, 1);
    assert.deepEqual(state.completedStepIndices, []);

    // Restart pose 1 resets timer back to full 40s
    state = timer.advancePlayerIfElapsed(state, cfg, t0 + 15000);
    state = timer.restartCurrentPose(state, cfg, t0 + 15000);
    assert.equal(timer.getPlayerSnapshot(state, cfg, t0 + 15000).remainingPhaseSeconds, 40);

    // Previous jumps back to pose 0
    state = timer.goToPreviousPose(state, cfg, t0 + 16000);
    assert.equal(state.currentPoseIndex, 0);
  });

  await test('Session persistence syncs only at checkpoints, restores interrupted pause, and isolates users', async () => {
    firestoreWriteLog.length = 0;
    sessionsStore.clear();

    const setObj = setsStore.get('set-valid');
    const created = await sessionService.startYogaSession('user-a', setObj);
    assert.equal(created.status, 'in_progress');
    assert.equal(created.userId, 'user-a');

    await sessionService.checkpointSessionPaused({
      userId: 'user-a',
      sessionId: created.id,
      currentPoseIndex: 1,
      completedStepIndices: [0],
      completedPoses: ['pose-pub-1'],
      elapsedActiveSeconds: 30,
      currentPhase: 'pose',
      remainingPhaseSeconds: 25,
    });

    // Account isolation checks
    const userBSessions = await sessionService.fetchUserYogaSessions('user-b');
    assert.equal(userBSessions.length, 0);
    const anonSessions = await sessionService.fetchUserYogaSessions(null);
    assert.equal(anonSessions.length, 0);

    const resumableA = await sessionService.fetchActiveResumableSession('user-a', 'set-valid');
    assert.ok(resumableA);
    assert.equal(resumableA.remainingPhaseSeconds, 25);

    const restored = timer.restorePlayerStateFromSession(resumableA, {
      preparationSeconds: 10,
      steps: [
        { poseId: 'pose-pub-1', durationSeconds: 30, restSecondsAfter: 5 },
        { poseId: 'pose-pub-2', durationSeconds: 45, restSecondsAfter: 0 },
      ],
    });
    assert.equal(restored.status, 'paused');
    assert.equal(restored.currentPoseIndex, 1);
    assert.equal(timer.getPlayerSnapshot(restored, {
      preparationSeconds: 10,
      steps: [
        { poseId: 'pose-pub-1', durationSeconds: 30, restSecondsAfter: 5 },
        { poseId: 'pose-pub-2', durationSeconds: 45, restSecondsAfter: 0 },
      ],
    }, 9999999).remainingPhaseSeconds, 25);

    await sessionService.completeYogaSession({
      userId: 'user-a',
      sessionId: created.id,
      totalPoses: 2,
      completedStepIndices: [0, 1],
      completedPoses: ['pose-pub-1', 'pose-pub-2'],
      elapsedActiveSeconds: 75,
    });

    const afterDone = await sessionService.fetchActiveResumableSession('user-a', 'set-valid');
    assert.equal(afterDone, null);
    assert.equal(firestoreWriteLog.length, 3); // Strictly 3 checkpoints: start, pause, complete

    // Skipping all poses (0 completed) records 'abandoned' instead of falsely marking 'completed'
    const skippedSess = await sessionService.startYogaSession('user-a', setObj);
    await sessionService.completeYogaSession({
      userId: 'user-a',
      sessionId: skippedSess.id,
      totalPoses: 2,
      completedStepIndices: [],
      completedPoses: [],
      elapsedActiveSeconds: 0,
    });
    assert.equal(sessionsStore.get(skippedSess.id).status, 'abandoned');
    assert.equal(sessionsStore.get(skippedSess.id).completedAt, null);
  });

  await test('Firestore and Storage rules enforce admin-only content writes and user-scoped sessions', async () => {
    const fsRules = fs.readFileSync(path.join(NIRVAHA_ROOT, 'firestore.rules'), 'utf8');
    const stRules = fs.readFileSync(path.join(NIRVAHA_ROOT, 'storage.rules'), 'utf8');

    assert.match(fsRules, /match \/yoga_poses\/\{poseId\}[\s\S]*isAdmin\(\)/);
    assert.match(fsRules, /match \/yoga_sets\/\{setId\}[\s\S]*isAdmin\(\)/);
    assert.match(fsRules, /match \/yoga_sessions\/\{sessionId\}[\s\S]*request\.auth\.uid/);
    assert.match(stRules, /match \/yoga\/\{allPaths=\*\*\}[\s\S]*isAdmin\(\)/);
  });

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
