import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';

/** INT-015 : une caméra qui ne démarre pas affiche un message, jamais « CAMERA_ERROR ». */

let startError: Error = Object.assign(new Error('Permission denied'), { name: 'NotAllowedError' });

vi.mock('html5-qrcode', () => ({
  Html5Qrcode: class {
    start() {
      return Promise.reject(startError);
    }
    stop() {
      return Promise.resolve();
    }
    clear() {}
  },
}));
vi.mock('next-intl', () => ({
  useTranslations: (ns?: string) => (key: string) => `${ns}.${key}`,
}));

import { QrScanner } from '@/components/checkin/qr-scanner';

describe('QrScanner — caméra indisponible', () => {
  it.each([
    ['NotAllowedError', 'Permission denied', 'denied'],
    ['NotFoundError', 'Requested device not found', 'none'],
    ['Error', 'boom', 'unknown'],
  ])('%s → message « %s »', async (name, message, kind) => {
    startError = Object.assign(new Error(message), { name });
    const onUnavailable = vi.fn();
    render(<QrScanner onScan={() => {}} paused={false} onUnavailable={onUnavailable} />);
    const alert = await screen.findByTestId('camera-problem');
    expect(alert).toHaveTextContent(`Checkin.camera.${kind}`);
    expect(alert.textContent).not.toContain('CAMERA_ERROR');
    await waitFor(() => expect(onUnavailable).toHaveBeenCalledWith(kind));
  });
});
