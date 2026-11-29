import { describe, expect, it } from 'vitest';
import { composeLicenseText, type LicenseFields } from './getLicenseAsText';

const fields = (homepage: string): LicenseFields => ({
  licenseName: 'CC0 1.0',
  licenseUrl: '',
  licenseText: '',
  creator: 'Someone',
  homepage,
  sourceTitle: 'Some Artwork',
  source: '',
});

describe('composeLicenseText', () => {
  it('calls a style a remix when someone else drew the artwork', () => {
    for (const url of [
      'https://example.com',
      'https://example.com/?from=www.dicebear.com',
      'https://www.dicebear.com.example.com',
    ]) {
      expect(composeLicenseText(fields(url))).toMatch(/^Remix of /);
    }
  });

  it('does not call a style by DiceBear a remix', () => {
    for (const url of [
      'https://www.dicebear.com',
      'https://www.dicebear.com/',
      'http://www.dicebear.com/artists/',
      'www.dicebear.com',
    ]) {
      expect(composeLicenseText(fields(url))).not.toContain('Remix of');
    }
  });

  it('prefers a text the settings already carry', () => {
    expect(composeLicenseText({ ...fields('https://example.com'), licenseText: 'As is' })).toBe('As is');
  });
});
