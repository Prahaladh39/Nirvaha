const fs = require('fs');
const path = require('path');
const Module = require('module');
const sucrase = require('sucrase');

const origLoad = Module._extensions['.ts'];
Module._extensions['.ts'] = function (mod, filename) {
  const src = fs.readFileSync(filename, 'utf8');
  const { code } = sucrase.transform(src, {
    transforms: ['typescript', 'imports'],
    filePath: filename,
  });
  return mod._compile(code, filename);
};
Module._extensions['.tsx'] = Module._extensions['.ts'];

// Stub React Native / Expo / Firebase modules for headless unit testing
const origResolve = Module._resolveFilename;
Module._resolveFilename = function (request, parent, isMain, options) {
  if (
    request === 'react-native' ||
    request === '@react-native-async-storage/async-storage' ||
    request === 'firebase/firestore' ||
    request.endsWith('config/firebase')
  ) {
    return `__stub__:${request}`;
  }
  if (request.endsWith('.png') || request.endsWith('.jpg') || request.endsWith('.mp3')) {
    return '__stub__:asset';
  }
  return origResolve.call(this, request, parent, isMain, options);
};

const origModLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request.endsWith('.png') || request.endsWith('.jpg') || request.endsWith('.mp3') || request === '__stub__:asset') {
    return 1;
  }
  if (
    request === 'react-native' ||
    request === '@react-native-async-storage/async-storage' ||
    request === 'firebase/firestore' ||
    request.endsWith('config/firebase') ||
    request.startsWith('__stub__:')
  ) {
    const id = request.startsWith('__stub__:') ? request.slice('__stub__:'.length) : request;
    if (id === 'react-native') {
      return {
        AppState: {
          currentState: 'active',
          addEventListener: () => ({ remove: () => {} }),
        },
      };
    }
    if (id === '@react-native-async-storage/async-storage') {
      const store = new Map();
      return {
        default: {
          getItem: async (k) => store.get(k) ?? null,
          setItem: async (k, v) => { store.set(k, v); },
        },
        getItem: async (k) => store.get(k) ?? null,
        setItem: async (k, v) => { store.set(k, v); },
      };
    }
    if (id === 'firebase/firestore') {
      return {
        collection: () => ({}),
        getDocs: async () => ({ docs: [] }),
        query: () => ({}),
        where: () => ({}),
      };
    }
    return { db: {} };
  }
  return origModLoad.call(this, request, parent, isMain);
};

require('./soundHealing.test.ts');
