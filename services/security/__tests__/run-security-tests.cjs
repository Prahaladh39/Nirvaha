#!/usr/bin/env node
/* global __dirname */

const assert = require('node:assert/strict');
const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { transform } = require('sucrase');

const ROOT = path.resolve(__dirname, '../../..');

let activeUid = null;
const asyncStore = new Map();

const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '@react-native-async-storage/async-storage') {
    return {
      __esModule: true,
      default: {
        getItem: async (k) => (asyncStore.has(k) ? asyncStore.get(k) : null),
        setItem: async (k, v) => {
          asyncStore.set(k, v);
        },
        removeItem: async (k) => {
          asyncStore.delete(k);
        },
        clear: async () => {
          asyncStore.clear();
        },
      },
    };
  }
  if (request.endsWith('config/firebase') || request.endsWith('config/firebase.ts')) {
    return {
      get auth() {
        return { currentUser: activeUid ? { uid: activeUid } : null };
      },
      db: {},
    };
  }
  return originalLoad.call(this, request, parent, isMain);
};

require.extensions['.ts'] = (mod, filename) => {
  const compiled = transform(fs.readFileSync(filename, 'utf8'), {
    transforms: ['typescript', 'imports'],
    filePath: filename,
  }).code;
  return mod._compile(compiled, filename);
};

async function main() {
  const { JournalStorageService } = require(path.join(ROOT, 'services/journal/JournalStorageService.ts'));
  const convMgr = require(path.join(ROOT, 'services/companion/ConversationHistoryManager.ts'));
  const memMgr = require(path.join(ROOT, 'services/companion/MemoryManager.ts'));
  const { consentService } = require(path.join(ROOT, 'services/consent/consentService.ts'));

  let passed = 0;
  let failed = 0;

  async function test(name, fn) {
    try {
      await fn();
      passed += 1;
      console.log(`  PASS  ${name}`);
    } catch (e) {
      failed += 1;
      console.error(`  FAIL  ${name}\n        ${e.message}`);
    }
  }

  console.log('\n=== Mobile Privacy, Isolation & Config Hardening Verification ===\n');

  await test('Local journals isolate strictly per authenticated user', async () => {
    asyncStore.clear();
    activeUid = 'user-alpha';
    await JournalStorageService.saveJournals([
      { id: 'j1', title: 'Alpha Secret', text: 'Private reflection', mood: 'Calm', moodEmoji: '🌿', timestamp: '2026-12-15T10:00:00Z' },
    ]);
    assert.equal((await JournalStorageService.loadJournals()).length, 1);

    activeUid = 'user-beta';
    assert.equal((await JournalStorageService.loadJournals()).length, 0);

    activeUid = null;
    assert.equal((await JournalStorageService.loadJournals()).length, 0);
  });

  await test('AI conversations & memory themes stay isolated across account switching', async () => {
    asyncStore.clear();
    activeUid = 'user-alpha';
    const session = convMgr.createConversation('nirvaha');
    await convMgr.addMessageToConversation(session, {
      id: 'm1',
      role: 'user',
      content: 'My goal is feeling calmer this month',
      timestamp: Date.now(),
    });
    await memMgr.saveMemory({
      recurringThemes: ['boundaries'],
      personalGoals: ['alpha private goal'],
      lifeEvents: [],
      emotionalHistory: [],
      lastUpdated: Date.now(),
    });

    activeUid = 'user-beta';
    const betaConv = await convMgr.loadLatestConversation('nirvaha');
    const betaMem = await memMgr.loadMemory();
    assert.equal(betaConv, null);
    assert.deepEqual(betaMem.personalGoals, []);
  });

  await test('Consent acceptance is isolated per account UID on shared device', async () => {
    asyncStore.clear();
    await consentService.saveConsent('user-alpha');
    assert.equal(await consentService.hasAcceptedCurrentConsent('user-alpha'), true);
    assert.equal(await consentService.hasAcceptedCurrentConsent('user-beta'), false);
  });

  await test('Firestore rules harden spacePosts, comments, moodLogs, notifications, bookings & yoga', async () => {
    const rules = fs.readFileSync(path.join(ROOT, 'firestore.rules'), 'utf8');
    assert.match(rules, /match \/bookings\/\{bookingId\}[\s\S]*allow read, write: if false;/);
    assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['likedBy', 'likesCount'\]\)/);
    assert.match(rules, /match \/comments\/\{commentId\}[\s\S]*request\.resource\.data\.authorId == request\.auth\.uid/);
    assert.match(rules, /match \/moodLogs\/\{logId\}[\s\S]*request\.resource\.data\.mood is string/);
    assert.match(rules, /match \/notifications\/\{notificationId\}[\s\S]*request\.resource\.data\.type == 'reply'/);
  });

  await test('Build & API hygiene excludes .env/credentials from EAS, blocks unused permissions & unbounded loops', async () => {
    const easignore = fs.readFileSync(path.join(ROOT, '.easignore'), 'utf8');
    assert.match(easignore, /^\.env$/m);
    assert.match(easignore, /^credentials\.json$/m);
    assert.match(easignore, /^\*\.pem$/m);

    const appConfig = fs.readFileSync(path.join(ROOT, 'app.config.js'), 'utf8');
    assert.match(appConfig, /android\.permission\.RECORD_AUDIO/);
    assert.match(appConfig, /android\.permission\.SYSTEM_ALERT_WINDOW/);

    const replicate = fs.readFileSync(path.join(ROOT, 'api/replicateClient.ts'), 'utf8');
    assert.equal(/while\s*\(true\)/.test(replicate), false);
    assert.match(replicate, /MAX_POLL_ATTEMPTS/);
  });

  console.log(`\nSummary: ${passed} passed, ${failed} failed\n`);
  if (failed > 0) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
