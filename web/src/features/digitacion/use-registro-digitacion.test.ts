import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { fakeApi, type FakeReply } from '../../test/fake-api';
import { useRegistroDigitacion } from './use-registro-digitacion';

afterEach(() => {
  vi.unstubAllGlobals();
});

function api(inicio: FakeReply = { status: 201, body: { registro: '7001.0.firma' } }) {
  return fakeApi({
    'POST /api/digitacion': () => inicio,
    'POST /api/digitacion/fin': () => ({ status: 204 }),
  });
}

const fin = (calls: { key: string }[]) => calls.filter((c) => c.key === 'POST /api/digitacion/fin');

describe('useRegistroDigitacion', () => {
  it('records the start on mount and the end on unmount', async () => {
    const { calls } = api();
    const { unmount } = renderHook(() => {
      useRegistroDigitacion('historicoCarga');
    });

    await waitFor(() => {
      expect(calls[0]).toMatchObject({
        key: 'POST /api/digitacion',
        body: { pantalla: 'historicoCarga' },
      });
    });
    await Promise.resolve();
    unmount();

    await waitFor(() => {
      expect(fin(calls)).toEqual([expect.objectContaining({ body: { registro: '7001.0.firma' } })]);
    });
  });

  it('records the end once when the page is closed', async () => {
    const { calls } = api();
    const { unmount } = renderHook(() => {
      useRegistroDigitacion('historicoCarga');
    });
    await waitFor(() => {
      expect(calls).toHaveLength(1);
    });
    await new Promise((resolve) => setTimeout(resolve, 0));

    window.dispatchEvent(new Event('pagehide'));
    unmount();

    await waitFor(() => {
      expect(fin(calls)).toHaveLength(1);
    });
  });

  it('does not try to close when the start failed', async () => {
    const { calls } = api({ status: 500, body: {} });
    const { unmount } = renderHook(() => {
      useRegistroDigitacion('historicoCarga');
    });
    await waitFor(() => {
      expect(calls).toHaveLength(1);
    });
    unmount();
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(fin(calls)).toHaveLength(0);
  });
});
