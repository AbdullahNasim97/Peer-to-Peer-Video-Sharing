import os from 'os';

/**
 * Returns the first non-internal IPv4 address on the machine.
 * Falls back to 127.0.0.1 if none is found.
 */
export function getLocalNetworkIp() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return '127.0.0.1';
}

/**
 * Logs all non-internal IPv4 addresses on startup.
 */
export function logAvailableAddresses(port) {
  const interfaces = os.networkInterfaces();
  console.log('\nLocal Signaling Server started!');
  console.log(`Port: ${port}`);
  console.log('Available on:');
  Object.entries(interfaces).forEach(([name, addrs]) => {
    addrs.forEach((iface) => {
      if (iface.family === 'IPv4' && !iface.internal) {
        console.log(`  - ${name}: http://${iface.address}:${port}`);
      }
    });
  });
  console.log('');
}
