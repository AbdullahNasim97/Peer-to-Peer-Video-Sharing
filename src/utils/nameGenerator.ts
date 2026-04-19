/**
 * Generates fun two-word random device names.
 * Format: <Adjective> <Animal/Noun>
 * e.g. "Scarlet Fox", "Neon Panda", "Silent Comet"
 */

const ADJECTIVES = [
  'Amber', 'Arctic', 'Blazing', 'Calm', 'Cobalt', 'Cosmic', 'Crimson',
  'Crystal', 'Daring', 'Dawn', 'Dusty', 'Electric', 'Ember', 'Emerald',
  'Fierce', 'Frosty', 'Glowing', 'Golden', 'Hidden', 'Indigo', 'Iron',
  'Jade', 'Lazy', 'Lunar', 'Midnight', 'Misty', 'Neon', 'Noble',
  'Obsidian', 'Onyx', 'Pale', 'Phantom', 'Primal', 'Quantum', 'Quiet',
  'Radiant', 'Raging', 'Rapid', 'Roaming', 'Royal', 'Ruby', 'Rustic',
  'Sacred', 'Savage', 'Scarlet', 'Shadow', 'Silent', 'Silver', 'Sleek',
  'Solar', 'Sonic', 'Spectral', 'Stellar', 'Storm', 'Swift', 'Tidal',
  'Turbo', 'Ultra', 'Velvet', 'Viral', 'Vivid', 'Wandering', 'Wild',
  'Zesty', 'Zen', 'Zippy',
];

const NOUNS = [
  'Badger', 'Bear', 'Blaze', 'Bolt', 'Bison', 'Cheetah', 'Comet',
  'Condor', 'Cougar', 'Crane', 'Dagger', 'Deer', 'Dingo', 'Drake',
  'Eagle', 'Echo', 'Falcon', 'Ferret', 'Fox', 'Gecko', 'Ghost',
  'Gorilla', 'Hawk', 'Heron', 'Hornet', 'Husky', 'Ibis', 'Jaguar',
  'Kestrel', 'Koala', 'Lance', 'Leopard', 'Lion', 'Lynx', 'Manta',
  'Mink', 'Moose', 'Nova', 'Orca', 'Osprey', 'Otter', 'Panda',
  'Panther', 'Parrot', 'Phoenix', 'Pony', 'Puma', 'Quasar', 'Raven',
  'Rhino', 'Rocket', 'Sabre', 'Serpent', 'Shark', 'Sparrow', 'Spectre',
  'Spike', 'Spirit', 'Storm', 'Tiger', 'Titan', 'Viper', 'Volt',
  'Walrus', 'Warden', 'Wolf', 'Wraith', 'Yak', 'Zephyr',
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Returns a random two-word device name like "Scarlet Fox" or "Neon Panda".
 * Each call generates a new combination from ~4,500 possible pairs.
 */
export function generateDeviceName(): string {
  return `${pick(ADJECTIVES)} ${pick(NOUNS)}`;
}
