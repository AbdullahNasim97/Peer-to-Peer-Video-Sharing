import os from 'os';

/**
 * Returns ALL non-internal IPv4 addresses on the machine.
 * This catches machines with multiple network interfaces (e.g. WiFi + Ethernet).
 */
export function getAllLocalNetworkIps() {
  const interfaces = os.networkInterfaces();
  const result = [];
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        result.push(iface.address);
      }
    }
  }
  return result.length > 0 ? result : ['127.0.0.1'];
}

/**
 * Returns the first non-internal IPv4 address.
 * Falls back to 127.0.0.1 if none found.
 */
export function getLocalNetworkIp() {
  const ips = getAllLocalNetworkIps();
  return ips[0];
}

/**
 * Logs all non-internal IPv4 addresses on startup.
 */
export function logAvailableAddresses(port, protocol = 'https') {
  const interfaces = os.networkInterfaces();
  console.log('\n🚀 Bridgelet Signaling Server started!');
  console.log(`Protocol: ${protocol.toUpperCase()}`);
  console.log(`Port: ${port}`);
  console.log('\nAvailable on:');
  for (const [name, addrs] of Object.entries(interfaces)) {
    for (const iface of addrs) {
      if (iface.family === 'IPv4' && !iface.internal) {
        console.log(`  📡 ${name}: ${protocol}://${iface.address}:${port}`);
      }
    }
  }
  console.log('');
}
