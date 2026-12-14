<script setup lang="ts">
import type { ChallengeView } from '#shared/challenge'

/** Invite friends to a challenge: the phone's share sheet, WhatsApp, or copy, with the code shown big. */
const props = defineProps<{ view: Pick<ChallengeView, 'code' | 'title' | 'host' | 'track' | 'level' | 'count' | 'minutes' | 'opensAt' | 'closesAt'> }>()
const { t, locale } = useI18n()
const { $track } = useNuxtApp()

const url = computed(() => `https://interview.promptjicode.com${locale.value === 'ar' ? '' : `/${locale.value}`}/c/${props.view.code}`)
const fmt = (ms: number) => new Date(ms).toLocaleString(locale.value === 'ar' ? 'ar-u-nu-latn' : locale.value, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
const title = computed(() => props.view.title || t('challenge.defaultTitle', { track: t(`tracks.${props.view.track}.name`), level: t(`levels.${props.view.level}.name`) }))
const text = computed(() => t('challenge.inviteText', {
  title: title.value,
  who: props.view.host ? t('challenge.inviteHost', { name: props.view.host }) : t('challenge.inviteMe'),
  track: t(`tracks.${props.view.track}.name`),
  level: t(`levels.${props.view.level}.name`),
  n: props.view.count,
  m: props.view.minutes,
  when: Date.now() >= props.view.opensAt ? t('challenge.inviteOpen', { when: fmt(props.view.closesAt) }) : t('challenge.inviteSoon', { when: fmt(props.view.opensAt) }),
  url: url.value,
  code: props.view.code.toUpperCase(),
}))

const canShare = ref(false)
onMounted(() => { canShare.value = typeof navigator.share === 'function' })
const copied = ref(false)
async function copy() {
  $track('click', { label: 'challenge:copy' })
  try {
    await navigator.clipboard.writeText(text.value)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  }
  catch { /* clipboard blocked */ }
}
async function share() {
  $track('click', { label: 'challenge:share' })
  try { await navigator.share({ title: title.value, text: text.value }) }
  catch { /* closed */ }
}
const wa = computed(() => `https://wa.me/?text=${encodeURIComponent(text.value)}`)
</script>

<template>
  <div>
    <div class="mb-3 flex items-center justify-between gap-3 rounded-2xl border border-dashed border-caramel/40 bg-caramel/[0.06] px-4 py-3">
      <span class="text-sm text-sand">{{ t('challenge.code') }}</span>
      <span class="font-mono text-2xl font-bold tracking-[0.2em] text-caramel" dir="ltr">{{ view.code.toUpperCase() }}</span>
    </div>
    <div class="flex flex-wrap gap-2">
      <a :href="wa" target="_blank" rel="noopener" class="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#25d366] px-4 py-3 font-bold text-[#0b2e17]" @click="$track('click', { label: 'challenge:whatsapp' })">
        <svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm4.5 12.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z" /></svg>
        WhatsApp
      </a>
      <button v-if="canShare" type="button" class="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-bold text-cream transition hover:bg-white/10" @click="share">
        <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
        {{ t('challenge.share') }}
      </button>
      <button type="button" class="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-3 font-bold text-cream transition hover:bg-white/10" @click="copy">
        <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2" /><path d="M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1" /></svg>
        {{ copied ? t('challenge.copied') : t('challenge.copy') }}
      </button>
    </div>
  </div>
</template>
