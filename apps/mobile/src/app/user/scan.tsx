import { useState } from 'react'
import { Linking, View } from 'react-native'
import { router } from 'expo-router'
import { CameraView, useCameraPermissions } from 'expo-camera'
import { Camera } from '@/components/icons'
import { joinTable } from '@resto/core'
import { radius } from '@resto/tokens'
import { useTheme } from '@/theme'
import { Banner, Button, Field, Input, Screen, Select, SlideAction, T, toast } from '@/components'
import { saveTable, useUser, userDevice } from '@/lib/session'

const tableFrom = (data: string) => data.match(/[?&]t=([\w-]+)/)?.[1] ?? data.match(/^puzzles:table:([\w-]+)$/)?.[1]

export default function Scan() {
  const { s, user } = useUser()
  const { c } = useTheme()
  const [perm, ask] = useCameraPermissions()
  const [tableId, setTableId] = useState<string>()
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  if (!user) return null
  const table = s.tables.find((t) => t.id === tableId)

  const join = () => {
    const r = joinTable(userDevice(user), tableId!, code)
    if (!r.ok) {
      return setError(r.msg)
    }
    saveTable(tableId!)
    toast(r.msg)
    router.back()
  }

  return (
    <Screen back title={table ? `Table ${table.label}` : 'Scan your table'} sub={table ? 'Enter the code your waiter shows you. It changes for every party.' : 'Point your camera at the QR code on the table.'}>
      {!table && (
        <View style={{ height: 320, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: c['surface-2'], alignItems: 'center', justifyContent: 'center', gap: 12 }}>
          {perm?.granted ? (
            <CameraView
              style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={({ data }) => {
                const id = tableFrom(data)
                if (id && s.tables.some((t) => t.id === id)) {
                  setTableId(id)
                } else setError('That QR code is not a Puzzles table.')
              }}
            />
          ) : (
            <>
              <Camera size={32} color={c['ink-muted']} />
              <T v="bodyS" c="ink-muted" align="center" style={{ maxWidth: 240 }}>Puzzles needs the camera to read the table QR code.</T>
              <Button variant="primary" label={perm && !perm.canAskAgain ? 'Open settings' : 'Allow camera'} onPress={() => (perm && !perm.canAskAgain ? Linking.openSettings() : ask())} />
            </>
          )}
        </View>
      )}
      {error ? <Banner tone="danger" body={error} /> : null}
      {table ? (
        <View style={{ gap: 16 }}>
          <Field label="Table code">
            <Input value={code} onChangeText={(t) => { setCode(t.replace(/\D/g, '').slice(0, s.settings.codeLength)); setError('') }} keyboardType="number-pad" autoFocus placeholder={'0'.repeat(s.settings.codeLength)} accessibilityLabel="Table code" tall style={{ fontSize: 24, letterSpacing: 8 }} />
          </Field>
          <SlideAction height={64} label="Slide to join the table" doneLabel="You’re at the table" disabled={code.length < s.settings.codeLength} disabledLabel="Enter the table code" onCommit={join} />
          <Button variant="ghost" label="Scan a different table" onPress={() => { setTableId(undefined); setCode(''); setError('') }} />
        </View>
      ) : (
        <Field label="No camera? Pick the table" help="The table number is on the QR card.">
          <Select label="Table" value={tableId} options={s.tables.map((t) => ({ value: t.id, label: `Table ${t.label}`, sub: s.areas.find((a) => a.id === t.areaId)?.name }))} onChange={setTableId} />
        </Field>
      )}
    </Screen>
  )
}
