import { describe, expect, it } from 'vitest';
import { isRemoteVersionNewer } from './appUpdater';

describe('isRemoteVersionNewer', () => {
  it('phát hiện bản mới khi buildId khác nhau', () => {
    expect(isRemoteVersionNewer('20261228180000-abc1234', { buildId: '20261228184500-def5678' })).toEqual({
      hasUpdate: true,
      latestBuildId: '20261228184500-def5678',
    });
  });

  it('không báo cập nhật khi buildId giống nhau (kể cả khoảng trắng)', () => {
    expect(isRemoteVersionNewer('20261228180000-abc1234', { buildId: ' 20261228180000-abc1234 ' })).toEqual({
      hasUpdate: false,
      latestBuildId: '20261228180000-abc1234',
    });
  });

  it('xử lý an toàn khi payload lỗi hoặc thiếu buildId', () => {
    expect(isRemoteVersionNewer('abc', null)).toEqual({ hasUpdate: false });
    expect(isRemoteVersionNewer('abc', {})).toEqual({ hasUpdate: false });
    expect(isRemoteVersionNewer('abc', { buildId: '' })).toEqual({ hasUpdate: false });
    expect(isRemoteVersionNewer('', { buildId: 'xyz' })).toEqual({
      hasUpdate: false,
      latestBuildId: 'xyz',
    });
  });
});
