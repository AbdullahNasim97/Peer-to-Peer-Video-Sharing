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

const ROOM_ADJECTIVES = [
  'Cozy', 'Grand', 'Secret', 'Vintage', 'Modern', 'Sunny', 'Hidden', 
  'Neon', 'Golden', 'Silver', 'Quiet', 'Rusty', 'Velvet', 'Electric',
  'Jackie\'s', 'Hollywood', 'Retro', 'Breezy', 'Cozy', 'Elite'
];

const ROOM_NOUNS = [
  'Couch Room', 'Dining Room', 'Studio', 'Lounge', 'Theater', 'Den', 
  'Suite', 'Corner', 'Balcony', 'Loft', 'Gallery', 'Basement', 'Hub',
  'Cinema', 'Nook', 'Parlor', 'Observatory', 'Library'
];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Returns a random two-word device name like "Scarlet Fox" or "Neon Panda".
 */
export function generateDeviceName(): string {
  return `${pick(ADJECTIVES)} ${pick(NOUNS)}`;
}

/**
 * Returns a random room name like "Jackie's Couch Room" or "Hollywood Studio".
 */
export function generateRoomName(): string {
  return `${pick(ROOM_ADJECTIVES)} ${pick(ROOM_NOUNS)}`;
}
