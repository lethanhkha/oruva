export interface ParsedUserAgent {
  browser: string;
  os: string;
  kind: 'mobile' | 'desktop';
  label: string;
}

export function parseUserAgent(userAgent: string | null): ParsedUserAgent {
  const ua = userAgent?.trim() ?? '';
  if (!ua) {
    return {
      browser: 'Trình duyệt web',
      os: 'Thiết bị không xác định',
      kind: 'desktop',
      label: 'Thiết bị không xác định',
    };
  }

  let browser = 'Trình duyệt web';
  if (/Edg\//i.test(ua)) {
    browser = 'Edge';
  } else if (/OPR\//i.test(ua) || /Opera/i.test(ua)) {
    browser = 'Opera';
  } else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) {
    browser = 'Chrome';
  } else if (/Firefox\//i.test(ua)) {
    browser = 'Firefox';
  } else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) {
    browser = 'Safari';
  }

  let os = 'Thiết bị khác';
  if (/iPhone|iPad|iPod/i.test(ua)) {
    os = 'iOS';
  } else if (/Android/i.test(ua)) {
    os = 'Android';
  } else if (/Windows/i.test(ua)) {
    os = 'Windows';
  } else if (/Mac OS X|Macintosh/i.test(ua)) {
    os = 'macOS';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  const kind: 'mobile' | 'desktop' =
    os === 'iOS' || os === 'Android' || /Mobile/i.test(ua) ? 'mobile' : 'desktop';

  return {
    browser,
    os,
    kind,
    label: `${browser} trên ${os}`,
  };
}
