<script setup lang="ts">
import type { ChallengeRun, ChallengeView } from '#shared/challenge'
import { RUN_KEY, formatPin, readCode } from '#shared/challenge'
import { isRude } from '#shared/profanity'
import type { StartResponse } from '#shared/types/quiz'
import type { MyChallenge } from '~/utils/myChallenges'

const route = useRoute()
const { t, locale } = useI18n()
const localePath = useLocalePath()
const { $track } = useNuxtApp()
const code = readCode(String(route.params.code ?? ''))

const { data: view, error: loadError, refresh, status: loadStatus } = await useFetch<ChallengeView>(`/api/challenge/${code}`)
if (loadError.value?.statusCode === 404) setResponseStatus(useRequestEvent()!, 404)

const heading = computed(() => view.value && (view.value.title || t('challenge.defaultTitle', { track: t(`tracks.${view.value.track}.name`), level: t(`levels.${view.value.level}.name`) })))
useSeoMeta({ title: () => heading.value ?? t('challenge.title'), description: () => t('challenge.seoDesc'), robots: 'noindex' })

const fmt = (ms: number) => new Date(ms).toLocaleString(locale.value === 'ar' ? 'ar-u-nu-latn' : locale.value, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
const fmtTime = (ms: number) => { const s = Math.round(ms / 1000); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` }

// Ticking clock for "starts in" and to open the challenge on time (no polling of the server)
const now = ref(Date.now())
let tick: ReturnType<typeof setInterval> | undefined
onMounted(() => { tick = setInterval(() => { now.value = Date.now() }, 1000) })
onBeforeUnmount(() => clearInterval(tick))
const status = computed(() => !view.value ? null : now.value < view.value.opensAt ? 'soon' : now.value < view.value.closesAt ? 'open' : 'closed')
watch(status, (s, old) => { if (old && s !== old) refresh() })
const startsIn = computed(() => {
  if (!view.value) return ''
  const s = Math.max(0, Math.round((view.value.opensAt - now.value) / 1000))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`
})

// What this device knows: made it (host key), played it, or has a run in progress
const me = ref<MyChallenge | undefined>()
const running = ref(false)
onMounted(() => {
  me.value = myChallenge(code)
  try {
    const run = JSON.parse(localStorage.getItem(RUN_KEY) ?? 'null') as (ChallengeRun & { deadline: number }) | null
    running.value = !!run && run.code === code && run.deadline > Date.now()
  }
  catch { /* private mode */ }
})
const played = computed(() => !!me.value?.player)

const name = ref('')
onMounted(() => { try { name.value = localStorage.getItem('pci_name') ?? '' } catch { /* private mode */ } })
const nameOk = computed(() => name.value.trim().length >= 2)
const rude = computed(() => isRude(name.value))
const joining = ref(false)
const joinError = ref<'' | 'already' | 'full' | 'closed' | 'rude' | 'limited' | 'error'>('')
async function join() {
  if (!view.value || joining.value || !nameOk.value || rude.value) return
  joining.value = true
  joinError.value = ''
  try {
    const r = await $fetch<StartResponse & ChallengeRun>(`/api/challenge/${code}/start`, {
      method: 'POST', body: { name: name.value, device: deviceId(), locale: locale.value },
    })
    const { code: c, player, pin, deadline, ...test } = r
    localStorage.setItem(RUN_KEY, JSON.stringify({ code: c, player, pin, deadline, test }))
    localStorage.setItem('pci_name', name.value.trim())
    rememberChallenge({ code: c, player, pin, title: view.value.title })
    $track('click', { label: 'challenge:join' })
    await navigateTo(localePath({ path: `/${r.track}/${r.level}`, query: { challenge: c } }))
  }
  catch (e) {
    const s = (e as { statusCode?: number }).statusCode
    joinError.value = s === 409 ? 'already' : s === 410 ? 'full' : s === 423 ? 'closed' : s === 422 ? 'rude' : s === 429 ? 'limited' : 'error'
    joining.value = false
  }
}
function resume() {
  if (view.value) navigateTo(localePath({ path: `/${view.value.track}/${view.value.level}`, query: { challenge: code } }))
}

// The host hides a player (rude name, joke entry)
const hiding = ref('')
async function hide(p: { id: string, name: string }) {
  if (!me.value?.key || !confirm(t('challenge.hideConfirm', { name: p.name }))) return
  hiding.value = p.id
  try {
    await $fetch(`/api/challenge/${code}/remove`, { method: 'POST', body: { key: me.value.key, player: p.id } })
    await refresh()
  }
  finally { hiding.value = '' }
}
const refreshing = computed(() => loadStatus.value === 'pending')
</script>

<template>
  <div class="mx-auto max-w-2xl pt-4">
    <NuxtLink :to="localePath('/challenge')" class="mb-5 inline-flex items-center gap-1.5 rounded-lg py-1 text-sm font-semibold text-sand transition hover:text-cream">
      <svg viewBox="0 0 24 24" class="size-4 rtl:rotate-180" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18 9 12l6-6" /></svg>
      {{ t('challenge.title') }}
    </NuxtLink>

    <div v-if="!view" class="rounded-3xl border border-white/10 bg-white/[0.03] p-8 text-center text-sand">
      {{ loadError?.statusCode === 404 ? t('challenge.notFound') : t('quiz.error') }}
    </div>

    <template v-else>
      <!-- Header -->
      <section class="setup-in mb-4 overflow-hidden rounded-3xl border border-white/10 bg-white/[0.03]">
        <div class="p-6">
          <div class="mb-3 flex flex-wrap items-center gap-2">
            <span class="rounded-full px-3 py-0.5 text-xs font-bold" :class="status === 'open' ? 'bg-good/15 text-good' : status === 'soon' ? 'bg-caramel/15 text-caramel' : 'bg-white/10 text-sand'">
              {{ status === 'open' ? t('challenge.statusOpen') : status === 'soon' ? t('challenge.statusSoon') : t('challenge.statusClosed') }}
            </span>
            <span class="rounded-full bg-white/5 px-3 py-0.5 text-xs font-bold text-sand">{{ t(`tracks.${view.track}.name`) }}</span>
            <span class="rounded-full bg-white/5 px-3 py-0.5 font-mono text-xs font-bold text-caramel">{{ t(`levels.${view.level}.name`) }}</span>
          </div>
          <h1 class="text-2xl leading-snug font-bold sm:text-3xl">{{ heading }}</h1>
          <p v-if="view.host" class="mt-1 text-sand">{{ t('challenge.by', { name: view.host }) }}</p>
          <p class="mt-3 text-sm text-cream/90">{{ t('challenge.details', { n: view.count, m: view.minutes }) }}</p>
          <p v-if="view.topics.length" class="mt-1 text-sm text-sand">{{ view.topics.map(tp => t(`topics.${tp}`)).join(' · ') }}</p>
          <p class="mt-1 text-sm text-sand">
            <template v-if="status === 'soon'">{{ t('challenge.opens', { when: fmt(view.opensAt) }) }} · </template>{{ t('challenge.closes', { when: fmt(view.closesAt) }) }}
          </p>
        </div>

        <!-- Join / continue / played -->
        <div class="border-t border-white/10 bg-white/[0.02] p-6">
          <ClientOnly>
            <div v-if="played" class="grid gap-3">
              <p class="font-bold">{{ t('challenge.played') }}</p>
              <NuxtLink v-if="me?.attempt" :to="localePath(`/result/${me.attempt}`)" class="rounded-xl bg-caramel py-3 text-center font-bold text-ink transition hover:brightness-110">{{ t('challenge.yourResult') }}</NuxtLink>
              <button v-else-if="running" type="button" class="rounded-xl bg-caramel py-3 font-bold text-ink" @click="resume">{{ t('challenge.continue') }}</button>
              <p v-if="me?.pin" class="text-sm text-sand">{{ t('challenge.yourPin') }}: <b class="font-mono text-cream" dir="ltr">{{ formatPin(me.pin) }}</b> · {{ t('challenge.pinNote') }}</p>
            </div>
            <div v-else-if="status === 'soon'" class="text-center">
              <p class="text-sm text-sand">{{ t('challenge.startsIn', { t: '' }) }}</p>
              <p class="font-mono text-4xl font-bold tabular-nums text-caramel" dir="ltr">{{ startsIn }}</p>
            </div>
            <form v-else-if="status === 'open'" class="grid gap-3" @submit.prevent="join">
              <label>
                <span class="mb-2 block text-sm font-bold text-sand">{{ t('challenge.yourName') }}</span>
                <input v-model="name" type="text" maxlength="30" autocomplete="given-name" required :placeholder="t('challenge.yourNamePlaceholder')" class="w-full rounded-xl border border-white/15 bg-ink-2 px-4 py-3 text-cream placeholder:text-sand/50 focus:border-caramel focus:outline-none">
              </label>
              <button type="submit" class="rounded-xl bg-caramel py-3.5 text-lg font-bold text-ink transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50" :disabled="joining || !nameOk || rude">
                {{ joining ? t('challenge.joining') : t('challenge.join') }}
              </button>
              <p class="text-xs text-sand/80">{{ t('challenge.joinNote', { m: view.minutes }) }}</p>
              <p v-if="rude || joinError" class="text-sm text-bad" role="alert">
                {{ rude || joinError === 'rude' ? t('challenge.rude') : joinError === 'already' ? t('challenge.already') : joinError === 'full' ? t('challenge.full') : joinError === 'closed' ? t('challenge.closedMsg') : joinError === 'limited' ? t('quiz.limited') : t('quiz.error') }}
              </p>
            </form>
            <p v-else class="text-sm text-sand">{{ t('challenge.closedMsg') }}</p>
          </ClientOnly>
        </div>
      </section>

      <!-- Invite -->
      <section v-if="status !== 'closed'" class="mb-4 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <h2 class="mb-3 font-bold">{{ t('challenge.invite') }}</h2>
        <ChallengeShare :view="view" />
      </section>

      <!-- Ranking -->
      <section class="rounded-3xl border border-white/10 bg-white/[0.03] p-5" aria-labelledby="board">
        <div class="mb-3 flex items-center justify-between gap-3">
          <div>
            <h2 id="board" class="font-bold">{{ t('challenge.board') }}</h2>
            <p class="text-xs text-sand">{{ t('challenge.startedN', { n: view.started, d: view.board.length }) }}</p>
          </div>
          <button type="button" class="flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-1.5 text-sm font-bold text-sand transition hover:text-cream disabled:opacity-50" :disabled="refreshing" @click="refresh()">
            <svg viewBox="0 0 24 24" class="size-4" :class="refreshing ? 'animate-spin' : ''" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-3-6.7L21 8" /><path d="M21 3v5h-5" /></svg>
            {{ t('challenge.refresh') }}
          </button>
        </div>
        <p v-if="!view.board.length" class="rounded-2xl bg-white/[0.03] p-6 text-center text-sand">{{ t('challenge.boardEmpty') }}</p>
        <ol v-else class="grid gap-1.5">
          <li
            v-for="p in view.board" :key="p.id"
            class="flex items-center gap-3 rounded-2xl px-3 py-2.5"
            :class="p.id === me?.player ? 'bg-caramel/15 ring-1 ring-caramel/50' : 'bg-white/[0.04]'"
          >
            <span class="grid size-8 shrink-0 place-items-center rounded-full font-mono text-sm font-bold" :class="p.rank === 1 ? 'bg-[#f5c542] text-ink' : p.rank === 2 ? 'bg-[#c9ced6] text-ink' : p.rank === 3 ? 'bg-[#d08a52] text-ink' : 'bg-white/5 text-sand'">{{ p.rank }}</span>
            <span class="min-w-0 flex-1 truncate font-bold" dir="auto">{{ p.name }}<span v-if="p.id === me?.player" class="ms-2 rounded bg-caramel px-1.5 text-xs text-ink">{{ t('challenge.you') }}</span></span>
            <span class="shrink-0 font-mono text-sm tabular-nums" dir="ltr"><b class="text-cream">{{ p.score }}/{{ p.total }}</b> <span class="text-sand">· {{ fmtTime(p.durationMs) }}</span></span>
            <ClientOnly>
              <button v-if="me?.key" type="button" class="shrink-0 rounded-lg px-2 py-1 text-xs text-sand transition hover:bg-bad/15 hover:text-bad disabled:opacity-50" :disabled="hiding === p.id" @click="hide(p)">{{ t('challenge.hide') }}</button>
            </ClientOnly>
          </li>
        </ol>
      </section>
      <ShareSite class="mt-4" />
    </template>
  </div>
</template>
