import { randomInt } from "node:crypto"

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

/**
 * Generates a human friendly 8 character PNR, e.g. "K7M2P9QX".
 */
export function generatePNR(length = 8): string {
  let pnr = ""
  for (let i = 0; i < length; i += 1) {
    pnr += ALPHABET[randomInt(0, ALPHABET.length)]
  }
  return pnr
}
