const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { transform } = require('sucrase');

// Stub non-JS asset imports (audio, video, images) so data modules load in Node
const assetExtensions = ['.mp3', '.mp4', '.png', '.jpg', '.jpeg', '.webp', '.svg', '.ttf', '.otf'];
for (const ext of assetExtensions) {
  Module._extensions[ext] = (mod, filename) => {
    mod.exports = filename;
  };
}

// Stub native/runtime-only modules that aren't needed for pure logic + mock-backend tests
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '@react-native-async-storage/async-storage') {
    const store = new Map();
    return {
      __esModule: true,
      default: {
        getItem: async (k) => (store.has(k) ? store.get(k) : null),
        setItem: async (k, v) => {
          store.set(k, v);
        },
        removeItem: async (k) => {
          store.delete(k);
        },
        clear: async () => {
          store.clear();
        },
      },
    };
  }
  if (request === 'firebase/firestore') {
    return {
      addDoc: async () => ({ id: 'stub' }),
      collection: () => ({}),
      doc: () => ({}),
      getDoc: async () => ({ exists: () => false, data: () => ({}) }),
      getDocs: async () => ({ forEach: () => {} }),
      limit: () => ({}),
      orderBy: () => ({}),
      query: () => ({}),
      setDoc: async () => {},
      where: () => ({}),
    };
  }
  if (request.endsWith('config/firebase') || request.endsWith('config/firebase.ts')) {
    return { auth: { currentUser: null }, db: {} };
  }
  return originalLoad.call(this, request, parent, isMain);
};

// Compile TypeScript files on-the-fly with sucrase
Module._extensions['.ts'] = function (mod, filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const { code } = transform(source, {
    transforms: ['typescript', 'imports'],
    filePath: filename,
  });
  mod._compile(code, filename);
};

require(path.resolve(__dirname, 'recommendations.test.ts'));
