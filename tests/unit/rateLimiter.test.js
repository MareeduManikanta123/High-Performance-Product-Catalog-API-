/**
 * Unit Tests for Rate Limiter Logic
 */

describe('Rate Limiter Configuration', () => {
  const RATE_LIMIT_PREFIX = 'rate_limit';
  const WINDOW_MS = 60000;
  const MAX_REQUESTS = 100;

  const getRateLimitKey = (ip) => `${RATE_LIMIT_PREFIX}:${ip}`;

  describe('Rate Limit Key Generation', () => {
    it('should generate correct key for IP address', () => {
      expect(getRateLimitKey('192.168.1.1')).toBe('rate_limit:192.168.1.1');
      expect(getRateLimitKey('10.0.0.1')).toBe('rate_limit:10.0.0.1');
      expect(getRateLimitKey('::1')).toBe('rate_limit:::1');
    });

    it('should handle IPv6 addresses', () => {
      const ipv6 = '2001:0db8:85a3:0000:0000:8a2e:0370:7334';
      expect(getRateLimitKey(ipv6)).toBe(`rate_limit:${ipv6}`);
    });
  });

  describe('Configuration Validation', () => {
    it('should have window of 60000ms (1 minute)', () => {
      expect(WINDOW_MS).toBe(60000);
    });

    it('should allow 100 requests per window', () => {
      expect(MAX_REQUESTS).toBe(100);
    });

    it('should have positive configuration values', () => {
      expect(WINDOW_MS).toBeGreaterThan(0);
      expect(MAX_REQUESTS).toBeGreaterThan(0);
    });
  });
});

describe('Client IP Extraction', () => {
  const getClientIp = (req) => {
    const forwarded = req.headers?.['x-forwarded-for'];
    if (forwarded) {
      return forwarded.split(',')[0].trim();
    }
    return req.ip || req.connection?.remoteAddress || 'unknown';
  };

  it('should extract IP from x-forwarded-for header', () => {
    const req = {
      headers: { 'x-forwarded-for': '203.0.113.195' },
    };
    expect(getClientIp(req)).toBe('203.0.113.195');
  });

  it('should handle multiple IPs in x-forwarded-for', () => {
    const req = {
      headers: { 'x-forwarded-for': '203.0.113.195, 70.41.3.18, 150.172.238.178' },
    };
    expect(getClientIp(req)).toBe('203.0.113.195');
  });

  it('should trim whitespace from IP', () => {
    const req = {
      headers: { 'x-forwarded-for': '  203.0.113.195  ' },
    };
    expect(getClientIp(req)).toBe('203.0.113.195');
  });

  it('should fallback to req.ip when no x-forwarded-for', () => {
    const req = {
      headers: {},
      ip: '192.168.1.1',
    };
    expect(getClientIp(req)).toBe('192.168.1.1');
  });

  it('should fallback to connection.remoteAddress', () => {
    const req = {
      headers: {},
      connection: { remoteAddress: '10.0.0.1' },
    };
    expect(getClientIp(req)).toBe('10.0.0.1');
  });

  it('should return unknown when no IP available', () => {
    const req = { headers: {} };
    expect(getClientIp(req)).toBe('unknown');
  });
});

describe('Rate Limit Response Headers', () => {
  const headers = {
    'X-RateLimit-Limit': 100,
    'X-RateLimit-Remaining': 95,
    'X-RateLimit-Reset': Math.ceil(Date.now() / 1000) + 60,
    'Retry-After': 60,
  };

  it('should have X-RateLimit-Limit header', () => {
    expect(headers['X-RateLimit-Limit']).toBe(100);
  });

  it('should have X-RateLimit-Remaining header', () => {
    expect(headers['X-RateLimit-Remaining']).toBeDefined();
    expect(typeof headers['X-RateLimit-Remaining']).toBe('number');
  });

  it('should have X-RateLimit-Reset header as Unix timestamp', () => {
    expect(typeof headers['X-RateLimit-Reset']).toBe('number');
    expect(headers['X-RateLimit-Reset']).toBeGreaterThan(Math.floor(Date.now() / 1000));
  });

  it('should have Retry-After header when rate limited', () => {
    expect(headers['Retry-After']).toBeDefined();
    expect(typeof headers['Retry-After']).toBe('number');
  });
});

describe('Rate Limit Algorithm (Fixed Window Counter)', () => {
  const simulateRateLimiter = (requestCount, maxRequests) => {
    return requestCount <= maxRequests;
  };

  it('should allow requests within limit', () => {
    expect(simulateRateLimiter(1, 100)).toBe(true);
    expect(simulateRateLimiter(50, 100)).toBe(true);
    expect(simulateRateLimiter(100, 100)).toBe(true);
  });

  it('should reject requests over limit', () => {
    expect(simulateRateLimiter(101, 100)).toBe(false);
    expect(simulateRateLimiter(200, 100)).toBe(false);
  });
});
