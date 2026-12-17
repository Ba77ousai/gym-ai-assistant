// Returns validated server settings and the corresponding cookie security mode.
export function readServerConfig(env = process.env) {
  const port = Number(env.PORT ?? '3000');
  const nodeEnv = env.NODE_ENV ?? 'development';
  const rawTrustProxyHops = env.TRUST_PROXY_HOPS ?? '0';

  if (
    typeof rawTrustProxyHops !== 'string' ||
    !/^[0-5]$/.test(rawTrustProxyHops)
  ) {
    throw new Error('TRUST_PROXY_HOPS must be an integer between 0 and 5.');
  }

  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.');
  }

  if (!['development', 'test', 'production'].includes(nodeEnv)) {
    throw new Error('NODE_ENV must be development, test, or production.');
  }

  return {
    port,
    nodeEnv,
    secureCookies: nodeEnv === 'production',
    trustProxyHops: Number(rawTrustProxyHops)
  };
}
