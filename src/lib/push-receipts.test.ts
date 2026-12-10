import { describe, expect, it } from 'vitest';

import { describeReceiptError } from './push-receipts';

describe('receipt error keeps the Apple reason Expo wraps in DeveloperError', () => {
  it('appends details.apns.reason to the code', () => {
    expect(describeReceiptError({ status: 'error', details: { error: 'DeveloperError', apns: { reason: 'BadDeviceToken' } } }))
      .toBe('DeveloperError:BadDeviceToken');
  });
  it('keeps the bare code when there is no reason, and the fallback when there is no code', () => {
    expect(describeReceiptError({ status: 'error', details: { error: 'DeviceNotRegistered' } })).toBe('DeviceNotRegistered');
    expect(describeReceiptError({ status: 'error' })).toBe('unknown_provider_error');
  });
  it('lets only letters and digits through, and bounds the length', () => {
    expect(describeReceiptError({ status: 'error', details: { error: 'DeveloperError', apns: { reason: "Bad'; drop table--" } } }))
      .toBe('DeveloperError:Baddroptable');
    expect(describeReceiptError({ status: 'error', details: { error: 'E', apns: { reason: 42 } } })).toBe('E');
    expect(describeReceiptError({ status: 'error', details: { error: 'E', apns: { reason: 'x'.repeat(500) } } }).length).toBeLessThanOrEqual(100);
  });
});
