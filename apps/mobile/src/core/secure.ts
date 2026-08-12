import * as SecureStore from 'expo-secure-store'

// The master seed and recovery phrase never leave the device keystore.
const SEED_KEY = 'peuple.seed'
const MNEMONIC_KEY = 'peuple.mnemonic'

export async function loadSeed(): Promise<string | null> {
  return SecureStore.getItemAsync(SEED_KEY)
}

export async function saveIdentity(seed: string, mnemonic: string): Promise<void> {
  await SecureStore.setItemAsync(SEED_KEY, seed)
  await SecureStore.setItemAsync(MNEMONIC_KEY, mnemonic)
}

export async function loadMnemonic(): Promise<string | null> {
  return SecureStore.getItemAsync(MNEMONIC_KEY)
}

export async function wipeIdentity(): Promise<void> {
  await SecureStore.deleteItemAsync(SEED_KEY)
  await SecureStore.deleteItemAsync(MNEMONIC_KEY)
}
