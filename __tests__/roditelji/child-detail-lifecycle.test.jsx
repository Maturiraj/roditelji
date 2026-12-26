// @vitest-environment happy-dom
import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchChildDetail, useChildDetail } from '@/lib/roditelji/useChildDetail';

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), from: vi.fn() }));
vi.mock('@/lib/supabase/client', () => ({ createClient: () => ({ rpc: mocks.rpc, from: mocks.from }) }));

const pending = new Map();
const dashboard = { activity: { daily: [0, 5], sections: [{ section: 'skripte', minutes: 5 }] }, last_active_at: '2026-12-20T10:00:00Z' };
const reply = { ok: true, json: async () => dashboard };

beforeEach(() => {
  for (const id of ['a', 'b']) {
    let resolve;
    const promise = new Promise(r => { resolve = r; });
    pending.set(id, { promise, resolve });
  }
  mocks.rpc.mockReset().mockResolvedValue({ data: { has_plan: true, pct: 40 }, error: null });
  mocks.from.mockReset();
  vi.stubGlobal('fetch', vi.fn(url => pending.get(url.split('/').pop()).promise));
});
afterEach(() => { cleanup(); pending.clear(); vi.unstubAllGlobals(); });

it('ignores a previous child response that arrives after the current selection', async () => {
  const view = renderHook(({ id }) => useChildDetail(id), { initialProps: { id: 'a' } });
  view.rerender({ id: 'b' });
  await act(async () => pending.get('b').resolve(reply));
  expect(view.result.current.data.childId).toBe('b');
  await act(async () => pending.get('a').resolve(reply));
  expect(view.result.current.data.childId).toBe('b');
});

it('clears the previous child detail when selection is removed', async () => {
  const view = renderHook(({ id }) => useChildDetail(id), { initialProps: { id: 'a' } });
  await act(async () => pending.get('a').resolve(reply));
  view.rerender({ id: null });
  expect(view.result.current).toEqual({ data: null, loading: false, error: null });
});

const fetchWith = response => {
  pending.get('b').resolve(response);
  return fetchChildDetail('b');
};

describe('roditelj čita sažetak', () => {
  const detail = async (response = reply) => {
    pending.get('a').resolve(response);
    return fetchChildDetail('a');
  };

  it('ne čita tablice djeteta; plan dolazi samo kao postotak', async () => {
    const data = await detail();
    expect(mocks.from).not.toHaveBeenCalled();
    expect(mocks.rpc).toHaveBeenCalledWith('parent_child_plan_summary', { p_child_id: 'a' });
    expect(data.plan).toEqual({ pct: 40 });
    expect(data.daily.map(d => d.minutes)).toEqual([0, 5]);
    expect(data.sections).toEqual(dashboard.activity.sections);
    expect(data).not.toHaveProperty('checklistTotal');
  });

  it('razlikuje plan bez tjedana, bez plana i grešku', async () => {
    mocks.rpc.mockResolvedValueOnce({ data: { has_plan: true, pct: null }, error: null });
    expect((await detail()).plan).toEqual({ pct: null });
    mocks.rpc.mockResolvedValueOnce({ data: { has_plan: false, pct: null }, error: null });
    expect((await detail()).plan).toBeNull();
    mocks.rpc.mockResolvedValueOnce({ data: null, error: { message: 'x' } });
    expect((await detail()).plan).toEqual({ unavailable: true });
  });

  it('bez dopuštenja rute javlja grešku', async () => {
    await expect(detail({ ok: false })).rejects.toThrow(/nisu dostupni/);
    await expect(fetchWith({ ok: false, status: 403 })).rejects.toThrow(/više nije aktivna/);
    expect(mocks.rpc).not.toHaveBeenCalled();
  });
});
