import { describe, expect, it } from 'vitest';
import { detectPwaPlatform } from './installPrompt';

describe('detectPwaPlatform', () => {
  it('ưu tiên nhận diện standalone khi đã cài thành app thật', () => {
    expect(
      detectPwaPlatform(
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/131.0 Mobile Safari/537.36',
        true
      )
    ).toBe('standalone');
  });

  it('nhận diện Chrome trên Android', () => {
    expect(
      detectPwaPlatform(
        'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
        false
      )
    ).toBe('android_chrome');
  });

  it('nhận diện Safari trên iPhone và iPadOS (MacIntel có cảm ứng)', () => {
    expect(
      detectPwaPlatform(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1',
        false,
        5
      )
    ).toBe('ios_safari');

    expect(
      detectPwaPlatform(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15',
        false,
        5
      )
    ).toBe('ios_safari');
  });

  it('nhận diện trình duyệt nhúng Zalo, Facebook, Messenger', () => {
    expect(
      detectPwaPlatform(
        'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36 Zalo/24.0',
        false
      )
    ).toBe('in_app_browser');

    expect(
      detectPwaPlatform(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 [FBAN/FBIOS;FBAV/440.0]',
        false,
        5
      )
    ).toBe('in_app_browser');
  });

  it('nhận diện máy tính Desktop', () => {
    expect(
      detectPwaPlatform(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        false,
        0
      )
    ).toBe('desktop');
  });
});
