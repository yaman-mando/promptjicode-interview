<script setup lang="ts">
/**
 * Phones only: a clear "install the app" button and a "share with friends" button.
 * Android/Chrome installs through the browser prompt; iPhone gets a short how-to sheet,
 * since Safari can't be asked to install from a page.
 */
const props = withDefaults(defineProps<{ share?: boolean }>(), { share: false })
const { t, locale } = useI18n()
const { canPrompt, showIosHint, install } = usePwa()
const { $track } = useNuxtApp()

const HIDE_KEY = 'pci_pwa_hide'
const hidden = ref(false)
onMounted(() => {
  try { hidden.value = Number(localStorage.getItem(HIDE_KEY) ?? 0) > Date.now() }
  catch { /* private mode */ }
})
function later() {
  hidden.value = true
  try { localStorage.setItem(HIDE_KEY, String(Date.now() + 14 * 86_400_000)) }
  catch { /* private mode */ }
}
const showInstall = computed(() => !hidden.value && (canPrompt.value || showIosHint.value))

const iosOpen = ref(false)
async function onInstall() {
  if (canPrompt.value) {
    $track('click', { label: 'pwa:install' })
    await install()
  }
  else {
    $track('click', { label: 'pwa:ios' })
    iosOpen.value = true
  }
}

const siteUrl = computed(() => `https://interview.promptjicode.com${locale.value === 'ar' ? '' : `/${locale.value}`}/?utm_source=share`)
const canNativeShare = ref(false)
onMounted(() => { canNativeShare.value = typeof navigator.share === 'function' })
const copied = ref(false)
async function onShare() {
  const text = t('promo.shareText')
  if (canNativeShare.value) {
    $track('click', { label: 'share:native' })
    try { await navigator.share({ title: 'PromptjiCode Interview', text, url: siteUrl.value }) }
    catch { /* closed the share sheet */ }
    return
  }
  $track('click', { label: 'share:copy' })
  try {
    await navigator.clipboard.writeText(`${text} ${siteUrl.value}`)
    copied.value = true
    setTimeout(() => { copied.value = false }, 2000)
  }
  catch { /* clipboard blocked */ }
}
const waHref = computed(() => `https://wa.me/?text=${encodeURIComponent(`${t('promo.shareText')} ${siteUrl.value}`)}`)
</script>

<template>
  <ClientOnly>
    <section v-if="showInstall || props.share" class="no-print mb-8 overflow-hidden rounded-2xl border border-caramel/30 bg-caramel/[0.07] md:hidden">
      <div v-if="showInstall" class="p-4">
        <div class="flex items-start gap-3">
          <img src="/icons/icon-192.png" alt="" width="48" height="48" class="size-12 shrink-0 rounded-xl">
          <div class="min-w-0 flex-1">
            <p class="font-bold text-cream">{{ t('promo.installTitle') }}</p>
            <p class="mt-0.5 text-sm leading-snug text-sand">{{ t('promo.installText') }}</p>
          </div>
          <button type="button" class="-me-1 -mt-1 grid size-8 shrink-0 place-items-center rounded-lg text-sand/70" :aria-label="t('promo.later')" @click="later">
            <svg viewBox="0 0 24 24" class="size-4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>
        <button type="button" class="mt-3 flex w-full items-center justify-center gap-2 rounded-xl bg-caramel py-3 text-base font-bold text-ink active:brightness-95" @click="onInstall">
          <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></svg>
          {{ t('pwa.install') }}
        </button>
      </div>

      <div v-if="props.share" class="p-4" :class="showInstall ? 'border-t border-caramel/20' : ''">
        <p class="font-bold text-cream">{{ t('promo.shareTitle') }}</p>
        <p class="mt-0.5 text-sm leading-snug text-sand">{{ t('promo.shareSub') }}</p>
        <div class="mt-3 flex gap-2">
          <button type="button" class="flex flex-1 items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 py-3 font-bold text-cream active:bg-white/10" @click="onShare">
            <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
            {{ copied ? t('promo.copied') : canNativeShare ? t('promo.share') : t('promo.copy') }}
          </button>
          <a :href="waHref" target="_blank" rel="noopener" class="flex items-center justify-center gap-2 rounded-xl bg-[#25d366] px-4 py-3 font-bold text-[#0b2e17]" :aria-label="'WhatsApp'" @click="$track('click', { label: 'share:whatsapp' })">
            <svg viewBox="0 0 24 24" class="size-5" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.8-1.2.2-.6.2-1.1.1-1.2l-.5-.3Z" /></svg>
            <span>WhatsApp</span>
          </a>
        </div>
      </div>
    </section>

    <!-- iPhone: how to add to the home screen -->
    <div v-if="iosOpen" class="fixed inset-0 z-50 flex items-end bg-black/60 md:hidden" @click.self="iosOpen = false">
      <div role="dialog" aria-modal="true" class="w-full rounded-t-3xl border-t border-white/10 bg-ink-2 p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <p class="text-lg font-bold text-cream">{{ t('promo.iosTitle') }}</p>
        <ol class="mt-4 grid gap-3 text-[15px] text-cream">
          <li class="flex items-center gap-3">
            <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-caramel">
              <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3" /><path d="m8 7 4-4 4 4" /><path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" /></svg>
            </span>
            {{ t('promo.ios1') }}
          </li>
          <li class="flex items-center gap-3">
            <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 text-caramel">
              <svg viewBox="0 0 24 24" class="size-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8v8M8 12h8" /></svg>
            </span>
            {{ t('promo.ios2') }}
          </li>
          <li class="flex items-center gap-3">
            <span class="grid size-9 shrink-0 place-items-center rounded-xl bg-white/10 font-bold text-caramel">✓</span>
            {{ t('promo.ios3') }}
          </li>
        </ol>
        <button type="button" class="mt-5 w-full rounded-xl bg-caramel py-3 font-bold text-ink" @click="iosOpen = false">{{ t('promo.gotIt') }}</button>
      </div>
    </div>
  </ClientOnly>
</template>
