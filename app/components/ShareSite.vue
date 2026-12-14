<script setup lang="ts">
/** "Share the site so more people benefit": the phone's share sheet (or copy), and WhatsApp. All screen sizes. */
const { t, locale } = useI18n()
const { $track } = useNuxtApp()

const url = computed(() => `https://interview.promptjicode.com${locale.value === 'ar' ? '' : `/${locale.value}`}/?utm_source=share`)
const text = computed(() => t('promo.shareText'))
const canShare = ref(false)
onMounted(() => { canShare.value = typeof navigator.share === 'function' })
const copied = ref(false)

async function share() {
  if (canShare.value) {
    $track('click', { label: 'share:box' })
    try { await navigator.share({ title: 'PromptjiCode Interview', text: text.value, url: url.value }) }
    catch { /* closed the share sheet */ }
    return
  }
  $track('click', { label: 'share:copy' })
  try {
    await navigator.clipboard.writeText(url.value)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  }
  catch { /* clipboard blocked */ }
}
const wa = computed(() => `https://wa.me/?text=${encodeURIComponent(`${text.value} ${url.value}`)}`)
</script>

<template>
  <section class="no-print flex flex-col gap-4 rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:flex-row sm:items-center sm:p-6">
    <span class="grid size-12 shrink-0 place-items-center rounded-2xl bg-caramel/15 text-caramel" aria-hidden="true">
      <svg viewBox="0 0 24 24" class="size-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M22 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8" /></svg>
    </span>
    <div class="min-w-0 flex-1">
      <h2 class="font-bold">{{ t('promo.boxTitle') }}</h2>
      <p class="mt-1 text-sm leading-relaxed text-sand">{{ t('promo.boxText') }}</p>
    </div>
    <div class="flex shrink-0 gap-2">
      <button type="button" class="flex flex-1 items-center justify-center gap-2 rounded-xl bg-caramel px-5 py-3 font-bold text-ink transition hover:brightness-110 sm:flex-none" @click="share">
        <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
        {{ copied ? t('promo.copied') : canShare ? t('promo.shareSite') : t('promo.copy') }}
      </button>
      <a :href="wa" target="_blank" rel="noopener" class="grid place-items-center rounded-xl bg-[#25d366] px-4 text-[#0b2e17]" aria-label="WhatsApp" @click="$track('click', { label: 'share:whatsapp' })">
        <svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm4.5 12.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z" /></svg>
      </a>
    </div>
  </section>
</template>
