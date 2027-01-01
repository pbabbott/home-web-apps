import { db } from '../../src/db';
import { getRequest } from '../jest.integration.setup';

// Real Postgres: covers the constraints and the moved built-in upsert. Uses
// the last hexagons and removes only the rows it makes, so a developer's own
// wall is left alone.
const SLOTS = [18, 19, 20];

const clean = () =>
  db.$client.query(
    `delete from wall_services where name = 'int-test' or (builtin_id = 'redis' and slot = any($1))`,
    [SLOTS],
  );

afterEach(clean);

const service = {
  slot: 20,
  name: 'int-test',
  checkType: 'tcp',
  target: 'db.example:5432',
  usedBy: ['a', 'b'],
};

const find = async (id: string) => {
  const res = await getRequest().get('/services').expect(200);

  return res.body.services.find((s: { id: string }) => s.id === id);
};

describe('wall services', () => {
  it('registers, edits, moves and removes a service', async () => {
    const { body } = await getRequest()
      .post('/services')
      .send(service)
      .expect(201);

    expect(await find(body.id)).toMatchObject({ slot: 20, usedBy: ['a', 'b'] });
    await getRequest().post('/services').send(service).expect(409);

    await getRequest()
      .patch(`/services/${body.id}`)
      .send({ slot: 19, usedBy: [] })
      .expect(204);
    expect(await find(body.id)).toMatchObject({ slot: 19, usedBy: [] });

    await getRequest().delete(`/services/${body.id}`).expect(204);
    expect(await find(body.id)).toBeUndefined();
  });

  it('moves a built-in twice', async () => {
    await getRequest().patch('/services/redis').send({ slot: 18 }).expect(204);
    await getRequest().patch('/services/redis').send({ slot: 19 }).expect(204);

    expect(await find('redis')).toMatchObject({ slot: 19, builtIn: true });
  });
});
