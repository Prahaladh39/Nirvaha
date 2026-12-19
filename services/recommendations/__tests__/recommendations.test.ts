import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { collectionItems } from '../../../constants/collectionData';
import { EventDocument } from '../../../types/events';
import {
  CatalogExperience,
  MoodLogSignal,
  RecommendationHistoryRecord,
  RecommendationUserState,
} from '../../../types/recommendations';
import {
  buildRecommendationCatalog,
  isExperienceAvailable,
} from '../RecommendationCatalog';
import {
  createEmptyRecommendationUserState,
  generateRecommendations,
  normalizeMoodToBucket,
} from '../RecommendationEngine';
import { applyRecommendationInteraction } from '../RecommendationState';
import {
  RecommendationStorage,
  RecommendationStorageBackend,
} from '../RecommendationStorage';

interface TestResult {
  name: string;
  passed: boolean;
  error?: string;
}

const results: TestResult[] = [];

async function runTest(name: string, fn: () => void | Promise<void>) {
  try {
    await fn();
    results.push({ name, passed: true });
    console.log(`  PASS  ${name}`);
  } catch (err: any) {
    results.push({ name, passed: false, error: err?.message || String(err) });
    console.error(`  FAIL  ${name}\n        ${err?.stack || err?.message}`);
  }
}

function makeSampleEvent(overrides: Partial<EventDocument> = {}): EventDocument {
  const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
  const dayAfter = new Date(Date.now() + 25 * 60 * 60 * 1000).toISOString();
  return {
    id: 'evt-yoga-01',
    title: 'Morning Restorative Yoga Gathering',
    shortDescription: 'Gentle breath-led movement for all levels.',
    fullDescription: 'A welcoming community yoga session.',
    category: 'yoga',
    tags: ['yoga', 'gentle', 'morning'],
    organizer: { name: 'Asha', email: 'asha@nirvaha.org' },
    media: { coverImageUrl: 'https://example.com/yoga.jpg' },
    schedule: {
      startDate: tomorrow,
      endDate: dayAfter,
      timezone: 'Asia/Kolkata',
      durationMinutes: 45,
      registrationDeadline: tomorrow,
    },
    location: { type: 'online', venueName: 'Online Sanctuary' },
    listingType: 'free_booking',
    bookingConfig: {
      capacity: 30,
      maxParticipantsPerBooking: 2,
      registrationOpenDate: new Date(Date.now() - 86400000).toISOString(),
      registrationCloseDate: tomorrow,
      requiredAttendeeFields: ['fullName', 'email'],
    },
    paymentConfig: { enabled: false, providerStatus: 'unconfigured' },
    publicationStatus: 'published',
    isFeatured: true,
    displayOrder: 1,
    notifyOnPublish: false,
    attendeeCount: 5,
    confirmedBookingsCount: 5,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function createInMemoryBackend(options?: { failRemoteReads?: boolean; failRemoteWrites?: boolean }) {
  const localStore = new Map<string, string>();
  const remoteStates = new Map<string, RecommendationUserState>();
  const remoteHistory = new Map<string, RecommendationHistoryRecord[]>();
  const remoteOnboarding = new Map<string, any>();
  const remoteMoods = new Map<string, MoodLogSignal[]>();

  let failReads = Boolean(options?.failRemoteReads);
  let failWrites = Boolean(options?.failRemoteWrites);

  const backend: RecommendationStorageBackend = {
    async getLocalItem(key) {
      return localStore.get(key) ?? null;
    },
    async setLocalItem(key, value) {
      localStore.set(key, value);
    },
    async readRemoteUserState(uid) {
      if (failReads) throw new Error('Simulated Firestore read failure');
      return remoteStates.get(uid) ?? null;
    },
    async writeRemoteUserState(uid, state) {
      if (failWrites) throw new Error('Simulated Firestore write failure');
      remoteStates.set(uid, state);
    },
    async appendRemoteHistory(uid, record) {
      if (failWrites) throw new Error('Simulated Firestore history write failure');
      const existing = remoteHistory.get(uid) ?? [];
      existing.push(record);
      remoteHistory.set(uid, existing);
    },
    async readRemoteOnboarding(uid) {
      if (failReads) throw new Error('Simulated onboarding read failure');
      return remoteOnboarding.get(uid) ?? null;
    },
    async readRemoteMoodLogs(uid) {
      if (failReads) throw new Error('Simulated mood read failure');
      return remoteMoods.get(uid) ?? [];
    },
  };

  return {
    backend,
    localStore,
    remoteStates,
    remoteHistory,
    remoteOnboarding,
    remoteMoods,
    setFailReads(v: boolean) {
      failReads = v;
    },
    setFailWrites(v: boolean) {
      failWrites = v;
    },
  };
}

export async function runAllTests() {
  const sampleSoundTracks = {
    chittodvega: [
      {
        id: 'chittodvega-soft-stream',
        title: 'Gentle Trickling Stream',
        description: 'Soft natural stream water for calm listening.',
        moodTag: 'Water',
        icon: '💧',
        duration: '0:31',
        category: 'chittodvega',
      },
    ],
    indriya_pratighata: [
      {
        id: 'indriya-pratighata-koshi-chimes',
        title: 'Koshi Wind Chimes',
        description: 'Spacious chime tones supporting calm focus.',
        moodTag: 'Chimes',
        icon: '🔔',
        duration: '1:10',
        category: 'indriya_pratighata',
      },
    ],
    ati_jagaran: [
      {
        id: 'ati-jagaran-ocean-waves',
        title: 'Shoreline Ocean Waves',
        description: 'Soft ocean waves curated for winding down.',
        moodTag: 'Rest',
        icon: '🌊',
        duration: '1:30',
        category: 'ati_jagaran',
      },
    ],
  };

  const realCatalog = buildRecommendationCatalog({
    collectionItemsByCategory: collectionItems,
    soundTracksByCategory: sampleSoundTracks,
    events: [makeSampleEvent()],
  });

  console.log('\n=== PRD-01 Personalized Wellbeing Recommendations Test Suite ===\n');

  await runTest('1. First-time user with no mood history receives 1-3 beginner-friendly diverse picks', () => {
    const res = generateRecommendations(realCatalog, {
      userId: 'new-user-1',
      recentMoods: [],
      onboarding: null,
      userState: createEmptyRecommendationUserState(),
    });

    assert.ok(res.items.length >= 1 && res.items.length <= 3, 'Must return 1 to 3 recommendations');
    assert.equal(res.isFallbackGeneral, true);
    assert.equal(res.primaryMoodBucket, 'neutral_unknown');
    assert.ok(res.items[0].experience.beginnerFriendly, 'Top pick should be beginner-friendly');
    const categories = new Set(res.items.map((r) => r.experience.category));
    assert.ok(categories.size >= 2, 'Should diversify across multiple wellbeing categories');
  });

  await runTest('2. Mood check-in updates recommendations dynamically', () => {
    const emptyState = createEmptyRecommendationUserState();
    const initial = generateRecommendations(realCatalog, {
      userId: 'u1',
      recentMoods: [],
      userState: emptyState,
    });

    const afterStressCheckIn = generateRecommendations(realCatalog, {
      userId: 'u1',
      currentMood: 'Anxious',
      recentMoods: [{ mood: 'Anxious', timestamp: new Date().toISOString() }],
      userState: emptyState,
    });

    assert.equal(afterStressCheckIn.primaryMoodBucket, 'stress_anxiety');
    assert.ok(
      ['breathing', 'sound', 'meditation'].includes(afterStressCheckIn.items[0].experience.category),
      `Expected calming category, got ${afterStressCheckIn.items[0].experience.category}`
    );
    assert.notEqual(
      afterStressCheckIn.contextLabel,
      initial.contextLabel,
      'Context label should update after mood check-in'
    );
  });

  await runTest('3. Different mood buckets produce tailored recommendations', () => {
    const emptyState = createEmptyRecommendationUserState();

    // Stress / Anxiety -> breathing / sound / meditation
    const stressed = generateRecommendations(realCatalog, {
      userId: 'u1',
      currentMood: 'Stressed',
      recentMoods: [],
      userState: emptyState,
    });
    assert.ok(['breathing', 'sound', 'meditation'].includes(stressed.items[0].experience.category));

    // Sad / Low -> gentle reflection / journaling / wisdom
    const sad = generateRecommendations(realCatalog, {
      userId: 'u1',
      currentMood: 'Sad',
      recentMoods: [],
      userState: emptyState,
    });
    assert.ok(['journaling', 'wisdom'].includes(sad.items[0].experience.category));

    // Happy / Gratitude -> gratitude journaling / positive wisdom / yoga
    const happy = generateRecommendations(realCatalog, {
      userId: 'u1',
      currentMood: 'Gratitude',
      recentMoods: [],
      userState: emptyState,
    });
    assert.ok(['journaling', 'wisdom', 'yoga'].includes(happy.items[0].experience.category));

    // Tired / Low-energy -> short gentle yoga or relaxation/sound
    const tired = generateRecommendations(realCatalog, {
      userId: 'u1',
      currentMood: 'Tired',
      recentMoods: [],
      userState: emptyState,
    });
    assert.ok(['yoga', 'sound', 'breathing'].includes(tired.items[0].experience.category));
    assert.ok((tired.items[0].experience.durationMinutes ?? 10) <= 10);

    // Check Home EmotionChips labels map cleanly
    assert.equal(normalizeMoodToBucket('Bliss'), 'happy_grateful');
    assert.equal(normalizeMoodToBucket('Reflection'), 'sad_low');
    assert.equal(normalizeMoodToBucket('Calm'), 'calm_balanced');
    assert.equal(normalizeMoodToBucket('Focus'), 'focused_clarity');
  });

  await runTest('4. Existing user activity affects ranking (frequent yoga boosts yoga; recent meditation avoided)', () => {
    const now = new Date();
    const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000).toISOString();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();

    let state = createEmptyRecommendationUserState(now);
    // Simulate frequent yoga completions
    state.recentCompletions = [
      { contentId: 'collection:yogasutras:ys-1', category: 'yoga', timestamp: yesterday },
      { contentId: 'collection:yogasutras:ys-2', category: 'yoga', timestamp: yesterday },
      { contentId: 'collection:yogasutras:ys-3', category: 'yoga', timestamp: twoHoursAgo },
      // Simulate recently completed meditation
      { contentId: 'sound:indriya-pratighata-koshi-chimes', category: 'meditation', timestamp: twoHoursAgo },
    ];
    state.categoryAffinity = {
      yoga: { weight: 14, updatedAt: now.toISOString() },
    };

    const res = generateRecommendations(realCatalog, {
      userId: 'u-active',
      currentMood: 'Balance',
      recentMoods: [],
      userState: state,
      sessionCompletedIds: ['sound:indriya-pratighata-koshi-chimes'],
      now,
    });

    assert.ok(
      res.items.some((r) => r.experience.category === 'yoga'),
      'Frequent yoga user should receive relevant yoga recommendation'
    );
    assert.ok(
      !res.items.some((r) => r.experience.id === 'collection:yogasutras:ys-3' && r.score > 40),
      'Just-completed item should not dominate'
    );
    assert.ok(
      !res.items.some((r) => r.experience.id === 'sound:indriya-pratighata-koshi-chimes'),
      'Recently completed meditation in same session must not be immediately re-recommended'
    );
  });

  await runTest('5. All recommended destinations resolve to real routes and block unavailable content', () => {
    const appRoot = path.resolve(__dirname, '../../../app');
    const verifiedStaticRoutes = new Set([
      '/breathe',
      '/(tabs)/journal',
      '/temple-of-balance',
      '/ancient-character-quiz',
      '/ancient-places',
    ]);

    for (const exp of realCatalog) {
      assert.equal(isExperienceAvailable(exp), true, `Catalog item ${exp.id} must be available`);
      const p = exp.route.pathname;
      if (verifiedStaticRoutes.has(p)) {
        const relFile =
          p === '/breathe'
            ? 'breathe.tsx'
            : p === '/(tabs)/journal'
            ? '(tabs)/journal.tsx'
            : `${p.slice(1)}/index.tsx`;
        assert.ok(fs.existsSync(path.join(appRoot, relFile)), `Route file missing for ${p}`);
      } else if (p.startsWith('/collection/')) {
        assert.ok(
          fs.existsSync(path.join(appRoot, 'collection/[categoryId]/[itemId].tsx')),
          'Collection item route file must exist'
        );
      } else if (p.startsWith('/sound-healing/category/')) {
        assert.ok(
          fs.existsSync(path.join(appRoot, 'sound-healing/category/[categoryId].tsx')),
          'Sound category route file must exist'
        );
      } else if (p.startsWith('/events/')) {
        assert.ok(
          fs.existsSync(path.join(appRoot, 'events/[id]/index.tsx')),
          'Event detail route file must exist'
        );
      } else {
        assert.fail(`Unexpected unverified route: ${p}`);
      }
    }

    // Verify cancelled / fully_booked / registration_closed events are excluded
    const unavailableCatalog = buildRecommendationCatalog({
      collectionItemsByCategory: {},
      soundTracksByCategory: {},
      events: [
        makeSampleEvent({ id: 'evt-cancelled', publicationStatus: 'cancelled' }),
        makeSampleEvent({
          id: 'evt-full',
          attendeeCount: 30,
          bookingConfig: {
            capacity: 30,
            maxParticipantsPerBooking: 1,
            registrationOpenDate: new Date().toISOString(),
            registrationCloseDate: new Date(Date.now() + 86400000).toISOString(),
            requiredAttendeeFields: ['fullName', 'email'],
          },
        }),
        makeSampleEvent({
          id: 'evt-closed',
          schedule: {
            startDate: new Date(Date.now() + 86400000).toISOString(),
            endDate: new Date(Date.now() + 90000000).toISOString(),
            timezone: 'Asia/Kolkata',
            durationMinutes: 60,
            registrationDeadline: new Date(Date.now() - 3600000).toISOString(),
          },
        }),
      ],
    });
    assert.ok(
      !unavailableCatalog.some((e) => e.sourceType === 'event'),
      'Cancelled, full, or closed events must never be recommended'
    );
  });

  await runTest('6. Save & Continue state updates and toggles accurately', () => {
    const target = realCatalog.find((c) => c.id === 'core:breathe-box-2min')!;
    let state = createEmptyRecommendationUserState();

    state = applyRecommendationInteraction(state, 'saved', target);
    assert.ok(state.savedIds.includes(target.id));

    const resWithSaved = generateRecommendations(realCatalog, {
      userId: 'u-save',
      recentMoods: [],
      userState: state,
    });
    const savedRec = resWithSaved.items.find((r) => r.experience.id === target.id);
    assert.ok(savedRec, 'Saved item should appear');
    assert.equal(savedRec.isSaved, true);
    assert.equal(savedRec.isContinue, true);

    state = applyRecommendationInteraction(state, 'unsaved', target);
    assert.ok(!state.savedIds.includes(target.id));
  });

  await runTest('7. Dismiss excludes item in session and rotates next eligible recommendation', () => {
    const state0 = createEmptyRecommendationUserState();
    const firstRun = generateRecommendations(realCatalog, {
      userId: 'u-dismiss',
      currentMood: 'Anxious',
      recentMoods: [],
      userState: state0,
    });
    const dismissedItem = firstRun.items[0].experience;

    const state1 = applyRecommendationInteraction(state0, 'dismissed', dismissedItem);
    const secondRun = generateRecommendations(realCatalog, {
      userId: 'u-dismiss',
      currentMood: 'Anxious',
      recentMoods: [],
      userState: state1,
      sessionDismissedIds: [dismissedItem.id],
    });

    assert.ok(
      !secondRun.items.some((r) => r.experience.id === dismissedItem.id),
      'Dismissed recommendation must not reappear in same session'
    );
    assert.ok(secondRun.items.length >= 1, 'Should rotate in next best valid recommendation');
  });

  await runTest('8. Not Relevant penalizes similar suggestions but decays and never permanently locks out category', () => {
    const now = new Date();
    const target = realCatalog.find((c) => c.id === 'core:breathe-box-2min')!;
    const state1 = applyRecommendationInteraction(
      createEmptyRecommendationUserState(now),
      'not_relevant',
      target,
      now
    );

    assert.ok(state1.notRelevantIds[target.id]);
    assert.equal(state1.notRelevantCategoryCounts[target.category].weight, 10);

    // Same session: exact item excluded
    const immediateRes = generateRecommendations(realCatalog, {
      userId: 'u-nr',
      currentMood: 'Calm',
      recentMoods: [],
      userState: state1,
      sessionNotRelevantIds: [target.id],
      now,
    });
    assert.ok(!immediateRes.items.some((r) => r.experience.id === target.id));

    // After 21 days, negative category weight has decayed substantially (< 2 points)
    const threeWeeksLater = new Date(now.getTime() + 21 * 24 * 60 * 60 * 1000);
    const laterRes = generateRecommendations(realCatalog, {
      userId: 'u-nr',
      currentMood: 'Stressed',
      recentMoods: [],
      userState: state1,
      now: threeWeeksLater,
    });
    assert.ok(
      laterRes.items.some((r) => r.experience.category === 'breathing'),
      'Single Not Relevant interaction must not permanently ban breathing category'
    );
  });

  await runTest('9. No repeated recommendation dominates same session & empty category fallback works', () => {
    // Only journaling and sound items available (e.g., yoga category empty)
    const partialCatalog: CatalogExperience[] = realCatalog.filter(
      (c) => c.category === 'journaling' || c.category === 'sound'
    );
    const res = generateRecommendations(partialCatalog, {
      userId: 'u-partial',
      currentMood: 'Energy',
      recentMoods: [],
      userState: createEmptyRecommendationUserState(),
    });
    assert.ok(res.items.length >= 1 && res.items.length <= 3);
    const ids = res.items.map((r) => r.experience.id);
    assert.equal(new Set(ids).size, ids.length, 'No duplicate items in recommendation list');
  });

  await runTest('10. Firebase persistence, offline queuing, sync recovery, and error resilience', async () => {
    const mem = createInMemoryBackend();
    const storage = new RecommendationStorage(mem.backend);
    const sample = realCatalog[0];
    const now = new Date();

    // Simulate offline write failure
    mem.setFailWrites(true);
    const nextState = applyRecommendationInteraction(
      createEmptyRecommendationUserState(now),
      'saved',
      sample,
      now
    );
    const historyRecord: RecommendationHistoryRecord = {
      userId: 'user-sync-1',
      contentId: sample.id,
      category: sample.category,
      title: sample.title,
      status: 'saved',
      moodContext: 'Calm',
      timestamp: now.toISOString(),
    };

    const offlineResult = await storage.persistInteraction('user-sync-1', nextState, historyRecord);
    assert.equal(offlineResult.synced, false, 'Should report offline queued state when Firestore write fails');

    // Simulate network back online & reload -> pending writes flush automatically
    mem.setFailWrites(false);
    const reload = await storage.loadUserState('user-sync-1');
    assert.equal(reload.syncFailed, false);
    assert.ok(reload.state.savedIds.includes(sample.id));
    assert.ok(
      mem.remoteStates.get('user-sync-1')?.savedIds.includes(sample.id),
      'Remote Firestore state should be synced after flush'
    );
    assert.equal(
      mem.remoteHistory.get('user-sync-1')?.length,
      1,
      'Queued history record should be flushed to Firestore'
    );

    // Simulate read failure -> falls back cleanly to local cache without throwing
    mem.setFailReads(true);
    const fallbackLoad = await storage.loadUserState('user-sync-1');
    assert.equal(fallbackLoad.fromCache, true);
    assert.equal(fallbackLoad.syncFailed, true);
    assert.ok(fallbackLoad.state.savedIds.includes(sample.id));
  });

  await runTest('11. Strict account isolation between User A, User B, and Guest', async () => {
    const mem = createInMemoryBackend();
    const storage = new RecommendationStorage(mem.backend);
    const itemA = realCatalog[0];
    const itemB = realCatalog[1];

    const stateA = applyRecommendationInteraction(
      createEmptyRecommendationUserState(),
      'saved',
      itemA
    );
    await storage.persistInteraction('uid-A', stateA, {
      userId: 'uid-A',
      contentId: itemA.id,
      category: itemA.category,
      title: itemA.title,
      status: 'saved',
      moodContext: 'Calm',
      timestamp: new Date().toISOString(),
    });

    const stateB = applyRecommendationInteraction(
      createEmptyRecommendationUserState(),
      'dismissed',
      itemB
    );
    await storage.persistInteraction('uid-B', stateB, {
      userId: 'uid-B',
      contentId: itemB.id,
      category: itemB.category,
      title: itemB.title,
      status: 'dismissed',
      moodContext: 'Tired',
      timestamp: new Date().toISOString(),
    });

    const loadedA = await storage.loadUserState('uid-A');
    const loadedB = await storage.loadUserState('uid-B');
    const loadedGuest = await storage.loadUserState(null);

    assert.deepEqual(loadedA.state.savedIds, [itemA.id]);
    assert.deepEqual(loadedA.state.dismissedUntil, {});
    assert.deepEqual(loadedB.state.savedIds, []);
    assert.ok(loadedB.state.dismissedUntil[itemB.id]);
    assert.deepEqual(loadedGuest.state.savedIds, []);
    assert.equal(mem.remoteStates.has('guest'), false, 'Guest must never write to Firestore');
  });

  await runTest('12. Non-clinical respectful wording & Home/Integration wiring checks', () => {
    const moods = ['Anxious', 'Stressed', 'Sad', 'Tired', 'Happy', 'Gratitude', 'Calm', 'Focus', null];
    const forbiddenClinical = /\b(diagnos|treat(s|ing|ment)?|cure(s|d)?|prescrib|disorder|therapy plan|clinical)\b/i;

    for (const mood of moods) {
      const res = generateRecommendations(realCatalog, {
        userId: 'u-copy',
        currentMood: mood,
        recentMoods: [],
        userState: createEmptyRecommendationUserState(),
      });
      for (const item of res.items) {
        assert.ok(
          !forbiddenClinical.test(item.reason),
          `Unsafe clinical claim found in reason: "${item.reason}"`
        );
        assert.ok(
          !forbiddenClinical.test(item.experience.description),
          `Unsafe clinical claim found in description: "${item.experience.description}"`
        );
      }
    }

    // Verify Home screen & RootLayout integrate the recommendation provider and UI
    const rootLayoutSrc = fs.readFileSync(path.resolve(__dirname, '../../../app/_layout.tsx'), 'utf8');
    const homeSrc = fs.readFileSync(path.resolve(__dirname, '../../../app/(tabs)/index.tsx'), 'utf8');
    const emotionChipsSrc = fs.readFileSync(
      path.resolve(__dirname, '../../../components/home/EmotionChips.tsx'),
      'utf8'
    );
    assert.ok(rootLayoutSrc.includes('RecommendationProvider'));
    assert.ok(homeSrc.includes('PersonalizedRecommendationsSection'));
    assert.ok(emotionChipsSrc.includes('logMoodSelection'));
  });

  await runTest('13. Switching moods caps picks at <=3 and opens distinct mood-tailored recommendations', () => {
    const emptyState = createEmptyRecommendationUserState();
    const nowIso = new Date().toISOString();

    const calmRes = generateRecommendations(realCatalog, {
      userId: 'u-switch',
      currentMood: 'Calm',
      recentMoods: [{ mood: 'Calm', timestamp: nowIso }],
      userState: emptyState,
    });
    assert.ok(calmRes.items.length >= 1 && calmRes.items.length <= 3);

    // Switch to Energy even with Calm still in recentMoods
    const energyRes = generateRecommendations(realCatalog, {
      userId: 'u-switch',
      currentMood: 'Energy',
      recentMoods: [
        { mood: 'Energy', timestamp: nowIso },
        { mood: 'Calm', timestamp: nowIso },
      ],
      userState: emptyState,
    });
    assert.ok(energyRes.items.length >= 1 && energyRes.items.length <= 3);
    assert.notEqual(
      energyRes.items[0].experience.id,
      calmRes.items[0].experience.id,
      'Switching from Calm to Energy must open different top recommendation'
    );

    // Switch to Reflection (sad_low)
    const reflectionRes = generateRecommendations(realCatalog, {
      userId: 'u-switch',
      currentMood: 'Reflection',
      recentMoods: [
        { mood: 'Reflection', timestamp: nowIso },
        { mood: 'Energy', timestamp: nowIso },
      ],
      userState: emptyState,
    });
    assert.ok(reflectionRes.items.length >= 1 && reflectionRes.items.length <= 3);
    assert.notEqual(
      reflectionRes.items[0].experience.id,
      energyRes.items[0].experience.id,
      'Switching from Energy to Reflection must open different top recommendation'
    );
  });

  await runTest('14. PersonalizedRecommendationsSection uses horizontal sliding window & EmotionChips syncs activeMood', () => {
    const sectionSrc = fs.readFileSync(
      path.resolve(__dirname, '../../../components/home/PersonalizedRecommendationsSection.tsx'),
      'utf8'
    );
    const emotionChipsSrc = fs.readFileSync(
      path.resolve(__dirname, '../../../components/home/EmotionChips.tsx'),
      'utf8'
    );

    assert.ok(sectionSrc.includes('horizontal'), 'Must render horizontal sliding ScrollView');
    assert.ok(sectionSrc.includes('snapToInterval'), 'Must snap cleanly between cards');
    assert.ok(sectionSrc.includes('scrollTo'), 'Must support sliding/resetting via scrollTo');
    assert.ok(sectionSrc.includes('dotsRow'), 'Must render pagination dots for sliding window');
    assert.ok(emotionChipsSrc.includes('activeMood'), 'EmotionChips must sync with activeMood');
  });

  const failed = results.filter((r) => !r.passed);
  console.log(`\n=== SUMMARY: ${results.length - failed.length}/${results.length} passed ===\n`);
  if (failed.length > 0) {
    process.exitCode = 1;
  }
}

runAllTests().catch((err) => {
  console.error('Fatal test failure:', err);
  process.exit(1);
});
