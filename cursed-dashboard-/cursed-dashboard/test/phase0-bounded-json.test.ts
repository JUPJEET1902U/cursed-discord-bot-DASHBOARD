import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readBoundedJson } from '../src/lib/bounded-json.ts';
const request = (body: string, headers: Record<string,string> = {}) => new Request('http://localhost', { method: 'POST', body, headers });
test('valid JSON and exact byte boundary', async () => {
  const raw = '{"name":"é"}'; const size = new TextEncoder().encode(raw).byteLength;
  assert.deepEqual(await readBoundedJson(request(raw), size), {ok:true,body:{name:'é'}});
  assert.deepEqual(await readBoundedJson(request(raw), size-1), {ok:false,status:413});
});
test('missing or false content length cannot bypass limit', async () => {
  for (const headers of [{}, {'content-length':'1'}] as Record<string,string>[]) assert.deepEqual(await readBoundedJson(request('"abcdef"',headers),4),{ok:false,status:413});
});
test('oversize declared body and malformed JSON', async () => {
  assert.deepEqual(await readBoundedJson(request('{}',{'content-length':'99'}),4),{ok:false,status:413});
  assert.deepEqual(await readBoundedJson(request('{'),4),{ok:false,status:400});
});
test('stream is cancelled on overflow', async () => {
  let cancelled = false;
  const stream = new ReadableStream<Uint8Array>({pull(c){ c.enqueue(new Uint8Array(8)); },cancel(){ cancelled = true; }});
  const req = new Request('http://localhost',{method:'POST',body:stream,duplex:'half'} as RequestInit);
  assert.deepEqual(await readBoundedJson(req,4),{ok:false,status:413}); assert.equal(cancelled,true);
});
test('malformed UTF-8 and empty body fail closed', async () => {
  const req = new Request('http://localhost',{method:'POST',body:new Uint8Array([0xff])});
  assert.deepEqual(await readBoundedJson(req,10),{ok:false,status:400});
  assert.deepEqual(await readBoundedJson(request(''),10),{ok:false,status:400});
});
