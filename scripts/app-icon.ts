import { crc32, deflateSync } from 'node:zlib'

// One original parcel stamp, padded for circular launcher masks.
const stamp = [
  '................',
  '.....######.....',
  '....#YYwwYY#....',
  '...#YYwwwwYY#...',
  '..############..',
  '..#Yooowwooox#..',
  '..#Yooowwooox#..',
  '..#Yoooooooox#..',
  '..#Yowwoowwox#..',
  '..#Yowwwwwwox#..',
  '..#Yoowwwwoox#..',
  '..#Yooowwooox#..',
  '..#xxxxxxxxxx#..',
  '...##########...',
  '................',
  '................',
]
const palette: Record<string, number[]> = {
  '.': [130, 218, 247],
  '#': [24, 46, 73],
  Y: [255, 226, 100],
  o: [255, 183, 38],
  x: [237, 119, 35],
  w: [255, 255, 244],
}

function uint(n: number) {
  const b = Buffer.alloc(4)
  b.writeUInt32BE(n)
  return b
}

function chunk(type: string, data: Buffer) {
  const bytes = Buffer.concat([Buffer.from(type), data])
  return Buffer.concat([uint(data.length), bytes, uint(crc32(bytes))])
}

export function appIcon(size: 192 | 512) {
  const scale = size / 16
  const pixels = Buffer.alloc(size * (size * 3 + 1))
  for (let y = 0; y < size; y++) {
    const row = stamp[Math.floor(y / scale)]
    for (let x = 0; x < size; x++)
      pixels.set(palette[row[Math.floor(x / scale)]], y * (size * 3 + 1) + 1 + x * 3)
  }
  return Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([uint(size), uint(size), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(pixels)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}
