import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import {
  applyProgressUpdate,
  createEmptyEngagementSummary,
  DEFAULT_BADGE_CATALOG,
  meetsCompletionCriteria,
} from '../ProgressBadgeEngine';

const results: { name: string; passed: boolean; error?: string }[] = [];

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

export async function runAllTests() {
  console.log('\n=== PRD-05 Content Progress & Badge Test Suite ===\n');

  await runTest('1. Brief viewing alone does not mark content complete or award badges', () => {
    const initial = createEmptyEngagementSummary();
    const res = applyProgressUpdate(initial, {
      contentId: 'sound:natures-eye-meditation',
      contentType: 'meditation',
      title: "Nature's Eye Meditation",
      category: 'healing-vibes',
      routePathname: '/(tabs)/sound-healing',
      positionSeconds: 5,
      durationSeconds: 90,
    });

    const rec = res.summary.progressMap['sound:natures-eye-meditation'];
    assert.equal(rec.status, 'in_progress');
    assert.equal(rec.positionSeconds, 5);
    assert.equal(rec.progressPercent, 6);
    assert.equal(res.newlyCompleted, false);
    assert.equal(res.newlyEarnedBadges.length, 0);
    assert.equal(Object.keys(res.summary.badges).length, 0);

    // Bogus didJustFinish at 0s on known 90s duration must not complete
    assert.equal(
      meetsCompletionCriteria({
        contentType: 'audio',
        positionSeconds: 0,
        durationSeconds: 90,
        didJustFinish: true,
      }),
      false
    );
  });

  await runTest('2. Resuming saves playback position and completes when threshold reached', () => {
    let state = createEmptyEngagementSummary();

    // Save mid-playback at 42s of 90s
    const mid = applyProgressUpdate(state, {
      contentId: 'collection:reset:calm-1',
      contentType: 'meditation',
      title: 'Evening Calm',
      category: 'reset',
      routePathname: '/collection/reset/calm-1',
      positionSeconds: 42,
      durationSeconds: 90,
    });
    state = mid.summary;
    assert.equal(state.progressMap['collection:reset:calm-1'].positionSeconds, 42);
    assert.equal(state.progressMap['collection:reset:calm-1'].status, 'in_progress');

    // Finish playback
    const done = applyProgressUpdate(state, {
      contentId: 'collection:reset:calm-1',
      contentType: 'meditation',
      title: 'Evening Calm',
      category: 'reset',
      routePathname: '/collection/reset/calm-1',
      positionSeconds: 90,
      durationSeconds: 90,
      didJustFinish: true,
    });
    state = done.summary;
    assert.equal(done.newlyCompleted, true);
    assert.equal(state.progressMap['collection:reset:calm-1'].status, 'completed');
    assert.equal(state.progressMap['collection:reset:calm-1'].positionSeconds, 0);
    assert.ok(state.badges['first_step'], 'Should earn First Step badge');
    assert.ok(state.badges['mindful_moment'], 'Should earn Mindful Moment badge');
  });

  await runTest('3. Duplicate completions and duplicate badge awards are prevented', () => {
    let state = createEmptyEngagementSummary();

    const first = applyProgressUpdate(state, {
      contentId: 'yoga:morning-flow',
      contentType: 'yoga',
      title: 'Morning Flow',
      category: 'yoga',
      routePathname: '/yoga/sets/morning-flow',
      positionSeconds: 180,
      durationSeconds: 180,
      explicitComplete: true,
    });
    state = first.summary;
    assert.equal(first.newlyCompleted, true);
    assert.ok(state.badges['first_step']);
    assert.ok(state.badges['yoga_journey']);
    const firstEarnedAt = state.badges['yoga_journey'].earnedAt;

    // Replay same yoga set
    const replay = applyProgressUpdate(state, {
      contentId: 'yoga:morning-flow',
      contentType: 'yoga',
      title: 'Morning Flow',
      category: 'yoga',
      routePathname: '/yoga/sets/morning-flow',
      positionSeconds: 180,
      durationSeconds: 180,
      explicitComplete: true,
    });
    assert.equal(replay.newlyCompleted, false);
    assert.equal(replay.newlyEarnedBadges.length, 0);
    assert.equal(replay.summary.totalCompletedCount, 1);
    assert.equal(replay.summary.badges['yoga_journey'].earnedAt, firstEarnedAt);
  });

  await runTest('4. Consistency (3 distinct days) and Explorer (5 distinct items) badges trigger accurately', () => {
    let state = createEmptyEngagementSummary();
    const days = [
      new Date('2026-12-10T10:00:00Z'),
      new Date('2026-12-11T10:00:00Z'),
      new Date('2026-12-12T10:00:00Z'),
      new Date('2026-12-12T12:00:00Z'),
      new Date('2026-12-12T15:00:00Z'),
    ];

    for (let i = 0; i < 5; i++) {
      const res = applyProgressUpdate(state, {
        contentId: `item-${i + 1}`,
        contentType: i === 0 ? 'breathing' : 'audio',
        title: `Practice ${i + 1}`,
        category: 'wellbeing',
        routePathname: '/breathe',
        positionSeconds: 60,
        durationSeconds: 60,
        explicitComplete: true,
        now: days[i],
      });
      state = res.summary;
    }

    assert.equal(state.activeDays.length, 3);
    assert.equal(state.totalCompletedCount, 5);
    assert.ok(state.badges['consistency_3d'], 'Consistency badge earned on 3 distinct days');
    assert.ok(state.badges['explorer_5'], 'Explorer badge earned on 5 distinct items');
  });

  await runTest('5. Badge definitions contain no clinical or medical claims', () => {
    const clinicalPattern = /\b(diagnos|treat|cure|prescrib|clinical|therapist|doctor)\b/i;
    for (const badge of DEFAULT_BADGE_CATALOG) {
      assert.ok(!clinicalPattern.test(badge.name));
      assert.ok(!clinicalPattern.test(badge.description));
      assert.ok(!clinicalPattern.test(badge.criteriaLabel));
    }
  });

  await runTest('6. PRD-06 Security rules, coupon hiding, and profile/player wiring checks', () => {
    const rulesSrc = fs.readFileSync(path.resolve(__dirname, '../../../firestore.rules'), 'utf8');
    assert.ok(rulesSrc.includes('match /badges/{badgeId}'), 'User badges must be protected');
    assert.ok(rulesSrc.includes('match /challengeProgress/{challengeId}'), 'Challenge progress must be server-managed');
    assert.ok(rulesSrc.includes('match /coupon_redemptions/{redemptionId}'), 'Coupon redemptions must be server-managed');
    assert.ok(rulesSrc.includes('allow write: if false;'), 'Critical engagement writes must be locked from client');

    const profileSrc = fs.readFileSync(path.resolve(__dirname, '../../../app/profile.tsx'), 'utf8');
    assert.ok(profileSrc.includes('ProgressBadgesSection'));
    assert.ok(profileSrc.includes('ChallengesCouponsSection'));

    const challengesUiSrc = fs.readFileSync(
      path.resolve(__dirname, '../../../components/profile/ChallengesCouponsSection.tsx'),
      'utf8'
    );
    assert.ok(
      challengesUiSrc.includes('visibleCoupons.length > 0'),
      'Coupons section must stay hidden when no active offers exist'
    );
  });

  const failed = results.filter((r) => !r.passed);
  console.log(`\n=== SUMMARY: ${results.length - failed.length}/${results.length} passed ===\n`);
  if (failed.length > 0) process.exitCode = 1;
}

runAllTests();
