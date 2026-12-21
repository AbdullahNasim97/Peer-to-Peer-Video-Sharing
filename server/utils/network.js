import os from 'os';

/**
 * Returns all non-internal IPv4 addresses on the machine
 * (several when the machine has Wi-Fi and Ethernet, for example).
 */
export function getAllLocalNetworkIps() {
  const result = [];
  for (const addrs of Object.values(os.networkInterfaces())) {
    for (const iface of addrs ?? []) {
      if (iface.family === 'IPv4' && !iface.internal) result.push(iface.address);
    }
  }
  return result.length > 0 ? result : ['127.0.0.1'];
}

/** Logs the addresses the server can be reached on. */
export function logAvailableAddresses(port, protocol = 'https') {
  console.log(`\n🚀 Nearcast signaling server (${protocol.toUpperCase()}, port ${port})`);
  for (const ip of getAllLocalNetworkIps()) console.log(`  📡 ${protocol}://${ip}:${port}`);
  console.log('');
}
