import assert from 'node:assert/strict';
import test from 'node:test';
import { loadTypeScriptModule } from './helpers/load-typescript.mjs';

const { vehicleYardCreateSchema, vehicleYardUpdateSchema } = loadTypeScriptModule('lib/validation/schemas.ts', {
  '../vehicleImagePaths': loadTypeScriptModule('lib/vehicleImagePaths.ts'),
});

test('editing vehicle details preserves an omitted status, arrival date and photo', () => {
  assert.deepEqual(vehicleYardUpdateSchema.parse({ model: '  Civic  ' }), { model: 'Civic' });
  assert.deepEqual(vehicleYardUpdateSchema.parse({ status: 'Scrapped', image: '' }), {
    status: 'Scrapped',
    image: '',
  });
});

test('vehicle arrival dates retain the selected calendar day', () => {
  assert.deepEqual(vehicleYardUpdateSchema.parse({ arrivedDate: '2024-02-29' }), {
    arrivedDate: new Date('2024-02-29T00:00:00.000Z'),
  });
  assert.equal(vehicleYardUpdateSchema.safeParse({ arrivedDate: '2025-02-29' }).success, false);
});

test('vehicle creation keeps the existing default status and supports an explicit arrival date', () => {
  const vehicle = { make: 'Honda', model: 'Civic', year: 2005, trim: 'SE', image: '', color: 'Black' };
  assert.deepEqual(vehicleYardCreateSchema.parse(vehicle), { ...vehicle, status: 'In_Yard' });
  assert.deepEqual(vehicleYardCreateSchema.parse({ ...vehicle, arrivedDate: '2024-02-29' }), {
    ...vehicle,
    arrivedDate: new Date('2024-02-29T00:00:00.000Z'),
    status: 'In_Yard',
  });
});
