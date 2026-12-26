import React from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useDirection } from '@/strings';

const mirrored = { transform: [{ scaleX: -1 }] };
const directional = new Set(['arrow-back', 'arrow-forward', 'chevron-forward', 'list-outline', 'log-in-outline', 'log-out-outline', 'open-outline']);

// Some buttons switch between a directional glyph and a logo or a check mark.
export function DirectionalIcon(props: React.ComponentProps<typeof Ionicons>) {
  const rtl = useDirection() === 'rtl';
  return <Ionicons {...props} style={rtl && props.name && directional.has(props.name) ? [props.style, mirrored] : props.style} />;
}
