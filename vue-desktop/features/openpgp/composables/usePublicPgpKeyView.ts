import { ref, watch, type Ref } from 'vue'

import { openPgpStorage } from '@/commons/utils/storages/storages'

export function usePublicPgpKeyView(publicPgpKey: Ref<string>) {
  const publicPgpKeyView = ref('')

  watch(
    publicPgpKey,
    async (armoredKey) => {
      if (armoredKey === '') {
        publicPgpKeyView.value = ''
        return
      }

      const keyInfo = await openPgpStorage.readArmoredKey(armoredKey)

      if (!keyInfo) {
        publicPgpKeyView.value = ''
        return
      }

      const nativeKey = openPgpStorage.getNativeKey(keyInfo) as {
        getAlgorithmInfo?: () => { bits?: number }
      }
      const bitSize = nativeKey.getAlgorithmInfo?.().bits ?? 0

      publicPgpKeyView.value =
        bitSize > 0 ? `${keyInfo.user} (${bitSize}-bit)` : keyInfo.user
    },
    { immediate: true },
  )

  return {
    publicPgpKeyView,
  }
}
