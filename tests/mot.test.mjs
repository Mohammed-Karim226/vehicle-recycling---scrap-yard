import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTypeScriptModule } from './helpers/load-typescript.mjs';

const registration = 'AA19AAA';
const tokenUrl = 'https://login.microsoftonline.com/00000000-0000-0000-0000-000000000001/oauth2/v2.0/token';
const vehicleUrl = `https://history.mot.api.gov.uk/v1/trade/vehicles/registration/${registration}`;
const scope = 'https://tapi.dvsa.gov.uk/.default';

function createClient(t, fetchMock) {
  const previousEnv = process.env;
  process.env = {
    MOT_API_KEY: 'test-api-key',
    DVSA_CLIENT_ID: 'test-client-id',
    DVSA_CLIENT_SECRET: 'test-client-secret',
    DVSA_TOKEN_URL: tokenUrl,
  };
  t.after(() => { process.env = previousEnv; });
  const fetch = t.mock.method(globalThis, 'fetch', fetchMock);
  return { ...loadTypeScriptModule('lib/mot.ts'), fetch };
}

test('the official MOT lookup uses one deadline and returns only the verified identity', async (t) => {
  const { lookupMOTVehicleIdentity, fetch } = createClient(t, async (url) => (
    String(url) === tokenUrl
      ? Response.json({ access_token: 'test-token', expires_in: 1200 })
      : Response.json({ registration: 'AA19 AAA', make: ' Ford ', model: ' Focus ', manufactureDate: '2019-03-04', motTests: [] })
  ));

  assert.deepEqual(await lookupMOTVehicleIdentity(' aa19-aaa '), { make: 'Ford', model: 'Focus', yearOfManufacture: 2019 });
  assert.equal(fetch.mock.callCount(), 2);
  const [oauth, lookup] = fetch.mock.calls.map((call) => call.arguments);
  assert.equal(String(oauth[0]), tokenUrl);
  assert.equal(oauth[1].method, 'POST');
  assert.deepEqual(Object.fromEntries(oauth[1].body), {
    grant_type: 'client_credentials',
    client_id: 'test-client-id',
    client_secret: 'test-client-secret',
    scope,
  });
  assert.equal(lookup[0], vehicleUrl);
  assert.equal(lookup[1].method, 'GET');
  assert.equal(lookup[1].headers.Authorization, 'Bearer test-token');
  assert.equal(lookup[1].headers['x-api-key'], 'test-api-key');
  assert.ok(oauth[1].signal instanceof AbortSignal);
  assert.equal(lookup[1].signal, oauth[1].signal);
  for (const [, options] of [oauth, lookup]) {
    assert.equal(options.cache, 'no-store');
    assert.equal(options.redirect, 'error');
  }
});

test('parallel MOT lookups share their token and refresh it as expiry approaches', async (t) => {
  let now = 0;
  let tokens = 0;
  t.mock.method(Date, 'now', () => now);
  const { lookupMOTVehicleIdentity } = createClient(t, async (url) => (
    String(url) === tokenUrl
      ? Response.json({ access_token: `test-token-${++tokens}`, expires_in: 100 })
      : Response.json({ registration, make: null, model: 'Focus', manufactureDate: null })
  ));

  const expected = { make: undefined, model: 'Focus', yearOfManufacture: undefined };
  assert.deepEqual(await Promise.all([lookupMOTVehicleIdentity(registration), lookupMOTVehicleIdentity(registration)]), [expected, expected]);
  now = 89_000;
  assert.deepEqual(await lookupMOTVehicleIdentity(registration), expected);
  assert.equal(tokens, 1);
  now = 91_000;
  assert.deepEqual(await lookupMOTVehicleIdentity(registration), expected);
  assert.equal(tokens, 2);
});

test('missing credentials, invalid plates and untrusted configuration never reach fetch', async (t) => {
  const { lookupMOTVehicleIdentity, fetch } = createClient(t, () => assert.fail('should not fetch'));
  assert.equal(await lookupMOTVehicleIdentity('AA19/AAA'), undefined);
  process.env.DVSA_SCOPE_URL = 'https://unexpected.example/.default';
  assert.equal(await lookupMOTVehicleIdentity(registration), undefined);
  process.env.DVSA_SCOPE_URL = scope;
  process.env.DVSA_TOKEN_URL = tokenUrl.replace('login.microsoftonline.com', 'unexpected.example');
  assert.equal(await lookupMOTVehicleIdentity(registration), undefined);
  process.env.DVSA_TOKEN_URL = `${tokenUrl}?unexpected=1`;
  assert.equal(await lookupMOTVehicleIdentity(registration), undefined);
  process.env.DVSA_TOKEN_URL = tokenUrl;
  delete process.env.MOT_API_KEY;
  assert.equal(await lookupMOTVehicleIdentity(registration), undefined);
  assert.equal(fetch.mock.callCount(), 0);
});

test('provider failures and unverified vehicle responses return no identity', async (t) => {
  const responses = [
    () => Response.json({ error: 'invalid_client' }, { status: 400 }),
    () => Response.json({ access_token: 'test-token', expires_in: 1200 }),
    () => Response.json({}, { status: 404 }),
    () => Response.json({ registration: 'AB19AAA', model: 'Focus' }),
    () => Response.json({ registration, manufactureDate: '2019-02-30', model: 12 }),
    () => { throw new TypeError('network unavailable'); },
  ];
  const warn = t.mock.method(console, 'warn', () => {});
  const { lookupMOTVehicleIdentity, fetch } = createClient(t, async () => responses.shift()());

  for (let attempt = 0; attempt < 5; attempt += 1) {
    assert.equal(await lookupMOTVehicleIdentity(registration), undefined);
  }
  assert.equal(fetch.mock.callCount(), 6);
  assert.deepEqual(warn.mock.calls.map((call) => call.arguments), [['DVSA MOT authentication failed', { statusCode: 400 }]]);
});
