import assert from 'node:assert/strict';
import test from 'node:test';

import client from './@base';
import { uploadViaPresign } from './assets';

const UPLOAD_URL = 'https://mindqna.s3.ap-northeast-2.amazonaws.com/2026-12-08/a.json?X-Amz-Signature=s';
const FILE_URL = 'https://mindqna.s3.amazonaws.com/2026-12-08/a.json';

async function withStubs(
  fetchImpl: (...args: unknown[]) => Promise<Response>,
  run: (calls: { post: unknown[][]; fetch: unknown[][] }) => Promise<void>,
) {
  const originalPost = client.post;
  const originalFetch = globalThis.fetch;
  const calls = { post: [] as unknown[][], fetch: [] as unknown[][] };
  client.post = (async (...args: unknown[]) => {
    calls.post.push(args);
    return { data: { uploadUrl: UPLOAD_URL, fileUrl: FILE_URL } };
  }) as typeof client.post;
  globalThis.fetch = (async (...args: unknown[]) => {
    calls.fetch.push(args);
    return fetchImpl(...args);
  }) as typeof fetch;
  try {
    await run(calls);
  } finally {
    client.post = originalPost;
    globalThis.fetch = originalFetch;
  }
}

test('asks for a presigned url, PUTs the file with only the signed Content-Type, and returns fileUrl', async () => {
  const file = new File(['{"v":"5"}'], 'a.json', { type: 'application/json' });

  await withStubs(
    async () => new Response(null, { status: 200 }),
    async (calls) => {
      const uri = await uploadViaPresign(file, 'application/json');

      assert.equal(uri, FILE_URL);
      assert.deepEqual(calls.post, [['/file-upload/presign', { contentType: 'application/json' }]]);
      assert.deepEqual(calls.fetch, [
        [UPLOAD_URL, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: file }],
      ]);
    },
  );
});

test('a network-level failure says the bucket CORS is the likely cause', async () => {
  await withStubs(
    async () => {
      throw new TypeError('Failed to fetch');
    },
    async () => {
      await assert.rejects(uploadViaPresign(new File(['{}'], 'a.json'), 'application/json'), /버킷 CORS/);
    },
  );
});

test('an S3 error status is reported with the status and does not return the url', async () => {
  await withStubs(
    async () => new Response('<Error/>', { status: 403 }),
    async () => {
      await assert.rejects(uploadViaPresign(new File(['{}'], 'a.json'), 'application/json'), (err: Error) => {
        assert.match(err.message, /HTTP 403/);
        assert.doesNotMatch(err.message, /CORS/);
        return true;
      });
    },
  );
});
