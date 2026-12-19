const fs = require('node:fs');
const Module = require('node:module');
const path = require('node:path');
const { transform } = require('sucrase');

const store = new Map();
const originalLoad = Module._load;
Module._load = function (request, parent, isMain) {
  if (request === '@react-native-async-storage/async-storage') {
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
      },
    };
  }
  if (request.endsWith('config/firebase') || request.endsWith('config/firebase.ts')) {
    return { auth: { currentUser: { uid: 'test-user-1' } }, db: {} };
  }
  return originalLoad.call(this, request, parent, isMain);
};

Module._extensions['.ts'] = function (mod, filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const { code } = transform(source, {
    transforms: ['typescript', 'imports'],
    filePath: filename,
  });
  mod._compile(code, filename);
};

require(path.resolve(__dirname, 'chat.test.ts'));
