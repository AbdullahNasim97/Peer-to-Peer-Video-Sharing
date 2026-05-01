const ROOM_ADJECTIVES = [
  'Cozy', 'Grand', 'Secret', 'Vintage', 'Modern', 'Sunny', 'Hidden', 
  'Neon', 'Golden', 'Silver', 'Quiet', 'Rusty', 'Velvet', 'Electric',
  'Jackie\'s', 'Hollywood', 'Retro', 'Breezy', 'Elite'
];

const ROOM_NOUNS = [
  'Couch Room', 'Dining Room', 'Studio', 'Lounge', 'Theater', 'Den', 
  'Suite', 'Corner', 'Balcony', 'Loft', 'Gallery', 'Basement', 'Hub',
  'Cinema', 'Nook', 'Parlor', 'Observatory', 'Library'
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateRoomName() {
  return `${pick(ROOM_ADJECTIVES)} ${pick(ROOM_NOUNS)}`;
}
