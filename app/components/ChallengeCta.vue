<script setup lang="ts">
import type { Level, Track } from '#shared/types/quiz'

/** "Challenge your friends": on the home page, and after a test with that test's settings. */
const props = defineProps<{ track?: Track, level?: Level, home?: boolean }>()
const { t } = useI18n()
const localePath = useLocalePath()
const to = computed(() => localePath({ path: '/challenge', query: props.track ? { track: props.track, level: props.level } : {} }))
</script>

<template>
  <section class="no-print relative overflow-hidden rounded-3xl border border-caramel/30 bg-gradient-to-br from-caramel/[0.14] to-transparent p-6 sm:p-7">
    <svg viewBox="0 0 24 24" class="pointer-events-none absolute -bottom-6 end-4 size-40 rotate-[-12deg] text-caramel/[0.08]" fill="currentColor" aria-hidden="true"><path d="M7 3h10v6a5 5 0 0 1-10 0V3Zm-4 1h3v4a3 3 0 0 1-3-3V4Zm15 0h3v1a3 3 0 0 1-3 3V4ZM11 15h2v4h3v2H8v-2h3v-4Z" /></svg>
    <h2 class="relative text-xl font-bold">{{ home ? t('challenge.title') : t('challenge.ctaTitle') }}</h2>
    <p class="relative mt-2 max-w-lg leading-relaxed text-sand">{{ home ? t('challenge.intro') : t('challenge.ctaText') }}</p>
    <NuxtLink :to="to" class="relative mt-4 inline-flex items-center gap-2 rounded-xl bg-caramel px-6 py-3 font-bold text-ink transition hover:brightness-110" @click="$track('click', { label: 'challenge:cta' })">
      <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" /></svg>
      {{ t('challenge.ctaButton') }}
    </NuxtLink>
  </section>
</template>
