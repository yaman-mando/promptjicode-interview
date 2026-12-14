<script setup lang="ts">
import type { ChallengeView } from '#shared/challenge'
import { CHALLENGE_COUNTS, CHALLENGE_MINUTES, CHALLENGE_WINDOWS, CODE_RE, PIN_RE, PLAYER_LIMITS, readCode, readPin } from '#shared/challenge'
import { isRude } from '#shared/profanity'
import type { Level, LevelsInfo, Topic, Track } from '#shared/types/quiz'
import { LEVELS, TRACKS, TRACK_LIST, isTrack } from '#shared/types/quiz'
import type { MyChallenge } from '~/utils/myChallenges'

const { t, locale } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const { $track } = useNuxtApp()

useSeoMeta({ title: () => t('challenge.seoTitle'), description: () => t('challenge.seoDesc'), ogTitle: () => t('challenge.seoTitle'), ogDescription: () => t('challenge.seoDesc') })

const { data: info } = await useFetch<LevelsInfo>('/api/levels')

// A test page can send its settings here: /challenge?track=backend&level=mid
const q = route.query
const track = ref<Track>(isTrack(q.track) ? q.track : 'frontend')
const level = ref<Level>(LEVELS.includes(q.level as Level) ? q.level as Level : 'mid')
const allTopics = ref(true)
const topics = ref<Topic[]>([])
const count = ref<number>(CHALLENGE_COUNTS.includes(Number(q.count) as never) ? Number(q.count) : 10)
const minutes = ref<number>(10)
const maxPlayers = ref<number>(50)
const later = ref(false)
const startAt = ref('')
const windowH = ref<number>(24)
const title = ref('')
const host = ref('')
onMounted(() => { try { host.value = localStorage.getItem('pci_name') ?? '' } catch { /* private mode */ } })

const hasQs = (tp: Topic) => !!info.value?.[level.value]?.topics[tp]
const trackTopicList = computed(() => [...TRACKS[track.value].core, ...TRACKS[track.value].extra].filter(hasQs))
watch(track, () => { allTopics.value = true; topics.value = [] })
function toggleTopic(tp: Topic) {
  allTopics.value = false
  topics.value = topics.value.includes(tp) ? topics.value.filter(x => x !== tp) : [...topics.value, tp]
  if (!topics.value.length) allTopics.value = true
}
const segBtn = (on: boolean) => on
  ? 'border-caramel bg-caramel/15 text-cream'
  : 'border-white/10 bg-white/[0.03] text-sand hover:border-white/30 hover:text-cream'
const windowLabel = (h: number) => h === 1 ? t('challenge.hour1') : h === 24 ? t('challenge.day1') : h === 72 ? t('challenge.days3') : t('challenge.hours', { n: h })

// "At a time I pick": local date and time, default one hour from now
function localInput(ms: number) {
  const d = new Date(ms)
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`
}
watch(later, (v) => { if (v && !startAt.value) startAt.value = localInput(Date.now() + 3600_000) })
const opensAt = computed(() => later.value && startAt.value ? new Date(startAt.value).getTime() : Date.now())

const rude = computed(() => isRude(title.value) || isRude(host.value))
const making = ref(false)
const error = ref<'' | 'error' | 'limited' | 'rude'>('')
const made = ref<ChallengeView | null>(null)
async function create() {
  if (making.value || rude.value) return
  making.value = true
  error.value = ''
  const open = Math.max(opensAt.value, Date.now())
  try {
    const r = await $fetch<{ code: string, key: string }>('/api/challenge', {
      method: 'POST',
      body: {
        track: track.value, level: level.value, topics: allTopics.value ? [] : topics.value, count: count.value, minutes: minutes.value,
        maxPlayers: maxPlayers.value, opensAt: open, closesAt: open + Math.max(windowH.value * 3600_000, minutes.value * 60_000),
        title: title.value, host: host.value,
      },
    })
    rememberChallenge({ code: r.code, key: r.key, title: title.value.trim() || null })
    try { if (host.value.trim()) localStorage.setItem('pci_name', host.value.trim()) } catch { /* private mode */ }
    made.value = await $fetch<ChallengeView>(`/api/challenge/${r.code}`)
    $track('click', { label: 'challenge:make' })
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }
  catch (e) {
    const code = (e as { statusCode?: number }).statusCode
    error.value = code === 429 ? 'limited' : code === 422 ? 'rude' : 'error'
  }
  finally { making.value = false }
}

// Enter a challenge code or a personal code
const find = ref('')
const findError = ref(false)
const finding = ref(false)
async function go() {
  findError.value = false
  const code = readCode(find.value)
  if (CODE_RE.test(code)) return navigateTo(localePath(`/c/${code}`))
  const pin = readPin(find.value)
  if (!PIN_RE.test(pin)) { findError.value = true; return }
  finding.value = true
  try {
    const r = await $fetch<{ code: string, attempt: string | null }>('/api/challenge/find', { query: { pin } })
    rememberChallenge({ code: r.code, pin, attempt: r.attempt ?? undefined })
    await navigateTo(localePath(r.attempt ? `/result/${r.attempt}` : `/c/${r.code}`))
  }
  catch { findError.value = true }
  finally { finding.value = false }
}

const mine = ref<MyChallenge[]>([])
onMounted(() => { mine.value = myChallenges() })
const fmt = (ms: number) => new Date(ms).toLocaleString(locale.value === 'ar' ? 'ar-u-nu-latn' : locale.value, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit' })
const madeTitle = computed(() => made.value && (made.value.title || t('challenge.defaultTitle', { track: t(`tracks.${made.value.track}.name`), level: t(`levels.${made.value.level}.name`) })))
</script>

<template>
  <div class="mx-auto max-w-2xl pt-4">
    <!-- Made: the link to send -->
    <section v-if="made" class="setup-in overflow-hidden rounded-3xl border border-caramel/30 bg-white/[0.03]">
      <div class="bg-caramel/15 p-6">
        <p class="text-sm font-bold text-caramel">{{ t('challenge.ready') }}</p>
        <h1 class="mt-1 text-2xl font-bold">{{ madeTitle }}</h1>
        <p class="mt-1 text-sm text-sand">
          {{ made.status === 'open' ? t('challenge.statusOpen') : t('challenge.opens', { when: fmt(made.opensAt) }) }} · {{ t('challenge.closes', { when: fmt(made.closesAt) }) }}
        </p>
      </div>
      <div class="grid gap-5 p-6">
        <div>
          <h2 class="mb-3 font-bold">{{ t('challenge.sendIt') }}</h2>
          <ChallengeShare :view="made" />
        </div>
        <NuxtLink :to="localePath(`/c/${made.code}`)" class="rounded-xl bg-caramel py-3 text-center font-bold text-ink transition hover:brightness-110">{{ t('challenge.openPage') }}</NuxtLink>
        <p class="text-xs leading-relaxed text-sand/80">{{ t('challenge.savedNote') }}</p>
      </div>
    </section>

    <template v-else>
      <div class="setup-in mb-6">
        <p class="mb-2 inline-flex rounded-full bg-caramel px-3 py-0.5 text-sm font-bold text-ink">{{ t('challenge.badge') }}</p>
        <h1 class="text-3xl font-bold">{{ t('challenge.title') }}</h1>
        <p class="mt-2 leading-relaxed text-sand">{{ t('challenge.intro') }}</p>
      </div>

      <!-- My challenges on this device -->
      <ClientOnly>
        <section v-if="mine.length" class="mb-4 rounded-3xl border border-white/10 bg-white/[0.03] p-5" aria-labelledby="mine">
          <h2 id="mine" class="mb-3 font-bold">{{ t('challenge.mine') }}</h2>
          <ul class="grid gap-2">
            <li v-for="c in mine.slice(0, 6)" :key="c.code">
              <NuxtLink :to="localePath(`/c/${c.code}`)" class="flex items-center gap-3 rounded-2xl bg-white/[0.04] px-4 py-3 transition hover:bg-white/[0.08]">
                <span class="min-w-0 flex-1 truncate font-bold">{{ c.title || c.code.toUpperCase() }}</span>
                <span class="shrink-0 rounded-full bg-white/5 px-2.5 py-1 text-xs font-bold text-sand">{{ c.key ? t('challenge.mineHost') : t('challenge.minePlayed') }}</span>
              </NuxtLink>
            </li>
          </ul>
        </section>
      </ClientOnly>

      <!-- Enter a code -->
      <form class="mb-4 flex flex-wrap items-end gap-2 rounded-3xl border border-white/10 bg-white/[0.03] p-5" @submit.prevent="go">
        <label class="min-w-0 flex-1 basis-56">
          <span class="mb-2 block text-sm font-bold text-sand">{{ t('challenge.find') }}</span>
          <input v-model="find" type="text" maxlength="12" autocapitalize="characters" autocomplete="off" :placeholder="t('challenge.findPlaceholder')" class="w-full rounded-xl border border-white/15 bg-ink-2 px-4 py-2.5 font-mono text-cream placeholder:font-sans placeholder:text-sand/50 focus:border-caramel focus:outline-none" dir="ltr">
        </label>
        <button type="submit" class="rounded-xl border border-white/15 bg-white/5 px-6 py-2.5 font-bold transition hover:bg-white/10 disabled:opacity-50" :disabled="finding || !find.trim()">{{ t('challenge.findGo') }}</button>
        <p v-if="findError" class="w-full text-sm text-bad" role="alert">{{ t('challenge.findNotFound') }}</p>
      </form>

      <!-- How it works -->
      <section class="mb-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5">
        <h2 class="mb-3 font-bold">{{ t('challenge.how') }}</h2>
        <ol class="grid gap-3">
          <li v-for="(k, i) in ['how1', 'how2', 'how3']" :key="k" class="flex items-start gap-3 text-[15px]">
            <span class="grid size-7 shrink-0 place-items-center rounded-full bg-caramel/15 font-mono text-sm font-bold text-caramel">{{ i + 1 }}</span>
            <span class="pt-0.5">{{ t(`challenge.${k}`) }}</span>
          </li>
        </ol>
      </section>

      <!-- Create -->
      <form class="grid gap-6 rounded-3xl border border-white/10 bg-white/[0.03] p-5 sm:p-7" @submit.prevent="create">
        <h2 class="text-xl font-bold">{{ t('challenge.create') }}</h2>

        <fieldset>
          <legend class="mb-2.5 text-sm font-bold text-sand">{{ t('challenge.track') }}</legend>
          <div class="inline-flex flex-wrap gap-1 rounded-xl bg-white/5 p-1">
            <button v-for="tr in TRACK_LIST" :key="tr" type="button" class="rounded-lg px-3 py-1.5 text-sm font-bold transition" :class="tr === track ? 'bg-cream text-ink' : 'text-sand hover:text-cream'" :aria-pressed="tr === track" @click="track = tr">{{ t(`tracks.${tr}.name`) }}</button>
          </div>
        </fieldset>
        <fieldset>
          <legend class="mb-2.5 text-sm font-bold text-sand">{{ t('challenge.level') }}</legend>
          <div class="inline-flex gap-1 rounded-xl bg-white/5 p-1">
            <button v-for="l in LEVELS" :key="l" type="button" class="rounded-lg px-3 py-1.5 font-mono text-sm font-bold transition" :class="l === level ? 'bg-caramel text-ink' : 'text-sand hover:text-cream'" :aria-pressed="l === level" @click="level = l">{{ t(`levels.${l}.name`) }}</button>
          </div>
        </fieldset>

        <fieldset>
          <legend class="mb-2.5 text-sm font-bold text-sand">{{ t('challenge.topics') }}</legend>
          <div class="flex flex-wrap gap-2">
            <button type="button" class="chip" :class="segBtn(allTopics)" :aria-pressed="allTopics" @click="allTopics = true; topics = []">{{ t('challenge.topicsAll') }}</button>
            <button v-for="tp in trackTopicList" :key="tp" type="button" class="chip" :class="segBtn(!allTopics && topics.includes(tp))" :aria-pressed="!allTopics && topics.includes(tp)" @click="toggleTopic(tp)">{{ t(`topics.${tp}`) }}</button>
          </div>
        </fieldset>

        <div class="grid gap-6 sm:grid-cols-2">
          <fieldset>
            <legend class="mb-2.5 text-sm font-bold text-sand">{{ t('challenge.count') }}</legend>
            <div class="flex flex-wrap gap-2">
              <button v-for="n in CHALLENGE_COUNTS" :key="n" type="button" class="chip min-w-14 font-mono" :class="segBtn(count === n)" :aria-pressed="count === n" @click="count = n">{{ n }}</button>
            </div>
          </fieldset>
          <fieldset>
            <legend class="mb-2.5 text-sm font-bold text-sand">{{ t('challenge.minutes') }}</legend>
            <div class="flex flex-wrap gap-2">
              <button v-for="m in CHALLENGE_MINUTES" :key="m" type="button" class="chip" :class="segBtn(minutes === m)" :aria-pressed="minutes === m" @click="minutes = m">{{ t('challenge.min', { n: m }) }}</button>
            </div>
          </fieldset>
        </div>

        <fieldset>
          <legend class="mb-2.5 text-sm font-bold text-sand">{{ t('challenge.players') }}</legend>
          <div class="flex flex-wrap gap-2">
            <button v-for="n in PLAYER_LIMITS" :key="n" type="button" class="chip min-w-14 font-mono" :class="segBtn(maxPlayers === n)" :aria-pressed="maxPlayers === n" @click="maxPlayers = n">{{ n }}</button>
          </div>
          <p class="mt-2 text-xs text-sand/80">{{ t('challenge.playersNote') }}</p>
        </fieldset>

        <fieldset>
          <legend class="mb-2.5 text-sm font-bold text-sand">{{ t('challenge.when') }}</legend>
          <div class="grid grid-cols-2 gap-1 rounded-xl bg-white/5 p-1 font-bold">
            <button type="button" class="rounded-lg py-2 text-sm transition" :class="!later ? 'bg-cream text-ink' : 'text-sand'" @click="later = false">{{ t('challenge.now') }}</button>
            <button type="button" class="rounded-lg py-2 text-sm transition" :class="later ? 'bg-cream text-ink' : 'text-sand'" @click="later = true">{{ t('challenge.later') }}</button>
          </div>
          <input v-if="later" v-model="startAt" type="datetime-local" class="mt-3 w-full rounded-xl border border-white/15 bg-ink-2 px-4 py-2.5 text-cream [color-scheme:dark] focus:border-caramel focus:outline-none" dir="ltr">
        </fieldset>
        <fieldset>
          <legend class="mb-2.5 text-sm font-bold text-sand">{{ t('challenge.window') }}</legend>
          <div class="flex flex-wrap gap-2">
            <button v-for="h in CHALLENGE_WINDOWS" :key="h" type="button" class="chip" :class="segBtn(windowH === h)" :aria-pressed="windowH === h" @click="windowH = h">{{ windowLabel(h) }}</button>
          </div>
        </fieldset>

        <div class="grid gap-4 sm:grid-cols-2">
          <label>
            <span class="mb-2.5 block text-sm font-bold text-sand">{{ t('challenge.name') }} <span class="font-normal text-sand/70">· {{ t('challenge.optional') }}</span></span>
            <input v-model="title" type="text" maxlength="60" :placeholder="t('challenge.namePlaceholder')" class="w-full rounded-xl border border-white/15 bg-ink-2 px-4 py-2.5 text-cream placeholder:text-sand/50 focus:border-caramel focus:outline-none">
          </label>
          <label>
            <span class="mb-2.5 block text-sm font-bold text-sand">{{ t('challenge.host') }} <span class="font-normal text-sand/70">· {{ t('challenge.optional') }}</span></span>
            <input v-model="host" type="text" maxlength="30" autocomplete="given-name" :placeholder="t('challenge.hostPlaceholder')" class="w-full rounded-xl border border-white/15 bg-ink-2 px-4 py-2.5 text-cream placeholder:text-sand/50 focus:border-caramel focus:outline-none">
          </label>
        </div>
        <p v-if="rude || error" class="text-sm text-bad" role="alert">{{ rude || error === 'rude' ? t('challenge.rude') : error === 'limited' ? t('challenge.limited') : t('challenge.error') }}</p>

        <button type="submit" class="rounded-xl bg-caramel py-3.5 text-lg font-bold text-ink transition hover:brightness-110 active:scale-[0.99] disabled:opacity-50" :disabled="making || rude">
          {{ making ? t('challenge.making') : t('challenge.make') }}
        </button>
      </form>
      <ShareSite class="mt-6" />
    </template>
  </div>
</template>
