import { AppState } from 'react-native'
import { createMMKV } from 'react-native-mmkv'
import * as Device from 'expo-device'
import { configureStore, flushStore } from '@resto/core'

export const kv = createMMKV({ id: 'puzzles' })

configureStore({
  storage: { getItem: (k) => kv.getString(k), setItem: (k, v) => kv.set(k, v) },
  device: `Phone · ${Device.modelName ?? 'unknown model'}`,
  api: process.env.EXPO_PUBLIC_API_URL || undefined,
})

AppState.addEventListener('change', (s) => s !== 'active' && flushStore())

export const prefs = {
  get: (k: string) => kv.getString(`pref.${k}`),
  set: (k: string, v: string) => kv.set(`pref.${k}`, v),
}
