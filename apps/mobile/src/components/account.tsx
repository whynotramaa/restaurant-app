import { useState } from 'react'
import { View } from 'react-native'
import { router } from 'expo-router'
import { Moon, Sun, LogOut } from '@/components/icons'
import { roleLabel, signOut } from '@resto/core'
import { useTheme } from '@/theme'
import { setView, useMe, viewLabel, pathFor, type View as ViewName } from '@/lib/session'
import { T } from './text'
import { Button, Press, Segmented } from './controls'
import { Avatar } from './display'
import { Sheet, toast } from './overlay'
import { Field } from './fields'

export function AccountSheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { name, setName, c } = useTheme()
  const { person, views, view } = useMe()
  if (!person) return null
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={person.name}
      sub={`${person.email} · ${person.roles.map(roleLabel).join(', ')}`}
      footer={
        <Button
          block
          variant="danger"
          label="Sign out"
          icon={(p) => <LogOut {...p} />}
          onPress={() => {
            onClose()
            signOut()
            router.replace('/sign-in')
          }}
        />
      }
    >
      {views.length > 1 && (
        <Field label="View" help="Each view shows only that job.">
          <Segmented<ViewName>
            block
            label="View"
            value={view ?? views[0]!}
            items={views.map((v) => ({ value: v, label: viewLabel[v] }))}
            onChange={(v) => {
              setView(v)
              onClose()
              router.replace(pathFor(v))
              toast(`Switched to the ${viewLabel[v].toLowerCase()} view.`)
            }}
          />
        </Field>
      )}
      <Field label="Theme">
        <Segmented
          block
          label="Theme"
          value={name}
          items={[
            { value: 'daylight', label: 'Light' },
            { value: 'evening', label: 'Dark' },
          ]}
          onChange={setName}
        />
      </Field>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {name === 'evening' ? <Moon size={16} color={c['ink-muted']} /> : <Sun size={16} color={c['ink-muted']} />}
        <T v="caption" c="ink-muted">Light is the default. Dark suits a dim room or the night shift.</T>
      </View>
    </Sheet>
  )
}

export function AccountButton({ size = 48 }: { size?: number }) {
  const { person } = useMe()
  const [open, setOpen] = useState(false)
  if (!person) return null
  return (
    <>
      <Press onPress={() => setOpen(true)} accessibilityLabel={`Account, ${person.name}`} style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
        <Avatar name={person.name} size={Math.min(40, size - 8)} />
      </Press>
      <AccountSheet open={open} onClose={() => setOpen(false)} />
    </>
  )
}
