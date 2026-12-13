'use strict';
/* Claude API 호출. 답은 JSON 텍스트로 받아 객체로 돌려준다. */
const Anthropic = require('@anthropic-ai/sdk');

const MODEL = 'claude-opus-5-5';
const MAX_TOKENS = 16000;
const TIMEOUT_MS = 50000;   // Firebase Hosting이 60초에 요청을 끊으므로 그 안에 끝낸다

function coded(code, message) {
  return Object.assign(new Error(message), { code });
}

function parseJson(text) {
  const body = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(body); }
  catch (err) { throw coded('bad_answer', 'answer was not JSON'); }
}

function createAsk(apiKey) {
  const client = new Anthropic({ apiKey, timeout: TIMEOUT_MS, maxRetries: 0 });
  return async function ask(prompt, images) {
    const content = images
      .map((data) => ({ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }))
      .concat([{ type: 'text', text: prompt }]);
    let response;
    try {
      response = await client.beta.messages.create({
        model: MODEL,
        max_tokens: MAX_TOKENS,
        output_config: { effort: 'low' },
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        messages: [{ role: 'user', content }],
      });
    } catch (err) {
      if (err instanceof Anthropic.RateLimitError) throw coded('rate_limited', err.message);
      if (err instanceof Anthropic.APIError) throw Object.assign(coded('server', err.message), { status: err.status });
      throw err;
    }
    if (response.stop_reason === 'refusal') throw coded('refused', 'request was declined');
    if (response.stop_reason === 'max_tokens') throw coded('bad_answer', 'answer was cut off');
    const text = response.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
    return parseJson(text);
  };
}

module.exports = { createAsk, parseJson };
