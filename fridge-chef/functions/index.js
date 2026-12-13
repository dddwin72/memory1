'use strict';
const { onRequest } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const { createHandler, createLimiter } = require('./handler.js');
const { createAsk } = require('./claude.js');
const logic = require('./logic.js');     // 배포 직전에 ../logic.js 에서 복사된다 (firebase.json predeploy)
const photos = require('./photos.js');

const anthropicKey = defineSecret('ANTHROPIC_API_KEY');
const limiter = createLimiter({ perClient: 30, windowMs: 10 * 60 * 1000, perDay: 500 });

let handler = null;
exports.api = onRequest(
  { secrets: [anthropicKey], maxInstances: 2, timeoutSeconds: 60, memory: '256MiB' },
  (req, res) => {
    if (!handler) handler = createHandler({ ask: createAsk(anthropicKey.value()), logic, photos, limiter });
    return handler(req, res);
  }
);
