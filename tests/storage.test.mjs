import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScriptModule } from './helpers/load-typescript.mjs';

const storageUrl = 'https://test-project.supabase.co';
const appUrl = 'https://test-scrap-yard.example';
const anonKey = 'test-anon-key';
const serviceRoleKey = 'test-service-role-key';

function createStorageFixture(t, { authorize = async () => {} } = {}) {
  const previousEnv = process.env;
  process.env = {
    NODE_ENV: 'test',
    DATABASE_URL: 'postgresql://test:test@localhost/test',
    NEXT_PUBLIC_SUPABASE_URL: storageUrl,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: anonKey,
    SUPABASE_SERVICE_ROLE_KEY: serviceRoleKey,
  };
  t.after(() => { process.env = previousEnv; });

  const steps = [];
  const fetchMock = t.mock.method(globalThis, 'fetch', async (url) => {
    const path = new URL(url).pathname.replace('/storage/v1', '');
    if (path.startsWith('/object/sign/')) {
      return Response.json({ signedURL: `${path}?token=test-image-token` });
    }
    steps.push('upload');
    return Response.json({ Id: 'image-id' });
  });
  const env = loadTypeScriptModule('lib/env.ts');
  const supabase = loadTypeScriptModule('lib/supabase.ts', { '@/lib/env': env });
  const vehicleImagePaths = loadTypeScriptModule('lib/vehicleImagePaths.ts');
  const { uploadImage } = loadTypeScriptModule('lib/storage.ts', {
    './supabase': supabase,
    './vehicleImagePaths': vehicleImagePaths,
    './auth/adminSession': {
      requireAdmin: async () => {
        steps.push('authorize');
        await authorize();
      },
    },
    './security/rateLimit': {
      enforceRateLimit: async () => { steps.push('rate limit'); },
    },
  });
  const { GET: getImage } = loadTypeScriptModule('app/api/vehicle-images/[filename]/route.ts', {
    '@/lib/supabase': supabase,
    '@/lib/vehicleImagePaths': vehicleImagePaths,
  });

  return { uploadImage, getImage, fetchMock, steps };
}

function donorImage() {
  const data = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
  return new File([data], 'vehicle.gif', { type: 'image/gif' });
}

test('authorized donor image uploads return a stable app path that issues a signed Storage redirect', async (t) => {
  const { uploadImage, getImage, fetchMock, steps } = createStorageFixture(t);

  const appPath = await uploadImage(donorImage());

  assert.deepEqual(steps, ['authorize', 'rate limit', 'upload']);
  assert.equal(fetchMock.mock.callCount(), 1);
  const [uploadUrl, uploadOptions] = fetchMock.mock.calls[0].arguments;
  assert.equal(uploadOptions.method, 'POST');
  assert.equal(uploadOptions.headers.get('apikey'), serviceRoleKey);
  assert.equal(uploadOptions.headers.get('authorization'), `Bearer ${serviceRoleKey}`);
  assert.match(appPath, /^\/api\/vehicle-images\/[0-9a-f-]{36}\.gif$/);
  const filename = appPath.split('/').at(-1);
  const objectPath = `vehicle-images/public/${filename}`;
  assert.equal(uploadUrl, `${storageUrl}/storage/v1/object/${objectPath}`);

  const request = new Request(new URL(appPath, appUrl));
  const response = await getImage(request, { params: Promise.resolve({ filename }) });

  assert.equal(fetchMock.mock.callCount(), 2);
  const [signingUrl, signingOptions] = fetchMock.mock.calls[1].arguments;
  assert.equal(signingUrl, `${storageUrl}/storage/v1/object/sign/${objectPath}`);
  assert.equal(signingOptions.method, 'POST');
  assert.equal(signingOptions.headers.get('apikey'), serviceRoleKey);
  assert.equal(signingOptions.headers.get('authorization'), `Bearer ${serviceRoleKey}`);
  const { expiresIn } = JSON.parse(signingOptions.body);
  assert.ok(Number.isInteger(expiresIn) && expiresIn > 0);
  assert.equal(response.status, 307);
  assert.equal(response.headers.get('cache-control'), 'private, no-store');
  assert.equal(response.headers.get('location'), `${signingUrl}?token=test-image-token`);
});

test('donor image uploads without an admin session never contact Storage', async (t) => {
  const unauthorized = new Error('Unauthorized');
  const { uploadImage, fetchMock, steps } = createStorageFixture(t, {
    authorize: async () => { throw unauthorized; },
  });

  await assert.rejects(uploadImage(donorImage()), unauthorized);
  assert.deepEqual(steps, ['authorize']);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('a malformed donor image filename returns 404 without contacting Storage', async (t) => {
  const { getImage, fetchMock } = createStorageFixture(t);
  const filename = 'draft.gif';
  const request = new Request(`${appUrl}/api/vehicle-images/${filename}`);

  const response = await getImage(request, { params: Promise.resolve({ filename }) });

  assert.equal(response.status, 404);
  assert.equal(fetchMock.mock.callCount(), 0);
});

test('vehicle image validation accepts both the app path and existing external URLs', () => {
  const vehicleImagePaths = loadTypeScriptModule('lib/vehicleImagePaths.ts');
  const { vehicleYardCreateSchema } = loadTypeScriptModule('lib/validation/schemas.ts', {
    '../vehicleImagePaths': vehicleImagePaths,
  });
  const imageSchema = vehicleYardCreateSchema.shape.image;
  const appPath = '/api/vehicle-images/316ccaa8-ba16-4cb6-8c4e-70638b39da21.gif';
  const externalUrl = 'https://images.example/vehicle.gif';

  assert.equal(imageSchema.parse(appPath), appPath);
  assert.equal(imageSchema.parse(externalUrl), externalUrl);
  assert.equal(imageSchema.safeParse('/api/vehicle-images/draft.gif').success, false);
});
