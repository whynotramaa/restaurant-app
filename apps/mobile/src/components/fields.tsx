import { forwardRef, useState, type ComponentRef, type ReactNode } from 'react'
import { Pressable, TextInput, View, type TextInputProps } from 'react-native'
import { Search, X } from '@/components/icons'
import { radius, touch, type, size } from '@resto/tokens'
import { useTheme } from '@/theme'
import { T } from './text'

export function Field({ label, help, error, children }: { label: string; help?: string; error?: string; children: ReactNode }) {
  return (
    <View style={{ gap: 8 }}>
      <T v="label" c="ink-muted" accessibilityRole="text">{label}</T>
      {children}
      {error ? <T v="bodyS" c="danger" accessibilityRole="alert">{error}</T> : help ? <T v="bodyS" c="ink-muted">{help}</T> : null}
    </View>
  )
}

export type InputProps = TextInputProps & { invalid?: boolean; prefix?: string; tall?: boolean }

export const Input = forwardRef<ComponentRef<typeof TextInput>, InputProps>(function Input({ invalid, prefix, tall, style, onFocus, onBlur, multiline, ...rest }, ref) {
  const { c } = useTheme()
  const [focus, setFocus] = useState(false)
  return (
    <View style={{ flexDirection: 'row', alignItems: multiline ? 'flex-start' : 'center', minHeight: tall ? touch.staff : 52, borderRadius: radius.sm, borderCurve: 'continuous', borderWidth: invalid || focus ? 1.5 : 1, borderColor: invalid ? c.danger : focus ? c.accent : c.line, backgroundColor: invalid || focus ? c.surface : c['surface-2'], paddingHorizontal: 18, gap: 8, boxShadow: focus && !invalid ? `0 0 0 4px ${c['accent-soft']}` : undefined }}>
      {prefix ? <T v="body" c="ink-muted">{prefix}</T> : null}
      <TextInput
        ref={ref}
        placeholderTextColor={c['ink-faint']}
        selectionColor={c.accent}
        multiline={multiline}
        onFocus={(e) => {
          setFocus(true)
          onFocus?.(e)
        }}
        onBlur={(e) => {
          setFocus(false)
          onBlur?.(e)
        }}
        style={[{ flex: 1, color: c.ink, fontFamily: type.body.fontFamily, fontSize: size.base, paddingVertical: multiline ? 12 : 0, minHeight: multiline ? 88 : undefined, textAlignVertical: multiline ? 'top' : 'center' }, style]}
        {...rest}
      />
    </View>
  )
})

export function MoneyInput({ value, onChange, symbol, autoFocus, label }: { value: string; onChange: (v: string) => void; symbol: string; autoFocus?: boolean; label: string }) {
  return <Input prefix={symbol} value={value} onChangeText={(t) => onChange(t.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" inputMode="decimal" autoFocus={autoFocus} accessibilityLabel={label} style={{ fontVariant: ['tabular-nums'] }} />
}

export function SearchInput({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', height: 52, borderRadius: radius.pill, backgroundColor: c['surface-2'], borderWidth: 1, borderColor: c.line, paddingLeft: 18, paddingRight: value ? 8 : 18, gap: 12 }}>
      <Search size={18} color={c['ink-muted']} />
      <TextInput value={value} onChangeText={onChange} placeholder={placeholder} placeholderTextColor={c['ink-faint']} selectionColor={c.accent} accessibilityLabel={placeholder} returnKeyType="search" style={{ flex: 1, color: c.ink, fontFamily: type.body.fontFamily, fontSize: size.base }} />
      {value ? (
        <Pressable onPress={() => onChange('')} accessibilityRole="button" accessibilityLabel="Clear search" hitSlop={6} style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}>
          <X size={18} color={c['ink-muted']} />
        </Pressable>
      ) : null}
    </View>
  )
}
