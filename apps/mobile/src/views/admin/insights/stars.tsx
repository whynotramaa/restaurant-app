import { View } from 'react-native'
import { Star } from '@/components/icons'
import { useTheme } from '@/theme'

export function Stars({ n }: { n: number }) {
  const { c } = useTheme()
  return (
    <View style={{ flexDirection: 'row', gap: 2 }} accessible accessibilityRole="image" accessibilityLabel={`${n} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star key={i} size={14} color={i <= n ? c['pop-butter'] : c['line-strong']} fill={i <= n ? c['pop-butter'] : 'transparent'} />
      ))}
    </View>
  )
}
