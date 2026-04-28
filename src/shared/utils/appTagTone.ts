import type { CSSProperties } from 'react'

export interface AppTagTone {
  chipStyle: CSSProperties
}

const TAG_TONES: ReadonlyArray<AppTagTone> = [
  {
    chipStyle: {
      background: 'linear-gradient(180deg, #F7FBFF 0%, #CFE1FF 100%)',
      borderColor: '#78A7FF',
      color: '#1B4D98',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.76), 0 6px 14px rgba(82, 142, 255, 0.18)',
    },
  },
  {
    chipStyle: {
      background: 'linear-gradient(180deg, #F9FFF3 0%, #D5F0BE 100%)',
      borderColor: '#91CB6F',
      color: '#2F6320',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.76), 0 6px 14px rgba(98, 173, 62, 0.18)',
    },
  },
  {
    chipStyle: {
      background: 'linear-gradient(180deg, #FFF9F2 0%, #FFD4AF 100%)',
      borderColor: '#FFAD70',
      color: '#91470E',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.76), 0 6px 14px rgba(255, 150, 66, 0.18)',
    },
  },
  {
    chipStyle: {
      background: 'linear-gradient(180deg, #FBF7FF 0%, #DDCCFF 100%)',
      borderColor: '#B18AFF',
      color: '#5C319E',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.76), 0 6px 14px rgba(142, 92, 255, 0.18)',
    },
  },
  {
    chipStyle: {
      background: 'linear-gradient(180deg, #FFFCEF 0%, #FADB85 100%)',
      borderColor: '#DFBC45',
      color: '#75590A',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.76), 0 6px 14px rgba(226, 181, 40, 0.18)',
    },
  },
  {
    chipStyle: {
      background: 'linear-gradient(180deg, #F3FFFB 0%, #C8F0E2 100%)',
      borderColor: '#72CEAE',
      color: '#1F6657',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.76), 0 6px 14px rgba(65, 180, 143, 0.18)',
    },
  },
  {
    chipStyle: {
      background: 'linear-gradient(180deg, #FFF7FA 0%, #FFD1E0 100%)',
      borderColor: '#EF92B5',
      color: '#9A2B5B',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.76), 0 6px 14px rgba(229, 101, 154, 0.18)',
    },
  },
  {
    chipStyle: {
      background: 'linear-gradient(180deg, #F4FCFD 0%, #CBE8EF 100%)',
      borderColor: '#7FC2D2',
      color: '#275D76',
      boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.76), 0 6px 14px rgba(78, 162, 188, 0.18)',
    },
  },
]

export const getAppTagTone = (tag: string): AppTagTone => {
  const normalizedTag = tag.trim().toLowerCase()
  let hash = 0

  for (let index = 0; index < normalizedTag.length; index += 1) {
    hash = (hash * 31 + normalizedTag.charCodeAt(index)) >>> 0
  }

  return TAG_TONES[hash % TAG_TONES.length] ?? TAG_TONES[0]
}
