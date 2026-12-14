<script setup lang="ts">
definePageMeta({ middleware: 'admin' })

const { t } = useI18n()
const localePath = useLocalePath()
const fresh = ref(false)
const { data: s, refresh, status } = await useFetch('/api/admin/challenges', {
  headers: useRequestHeaders(['cookie']),
  query: computed(() => (fresh.value ? { fresh: '1' } : {})),
  watch: false,
})
async function reload() {
  fresh.value = true
  await refresh()
  fresh.value = false
}

const maxDaily = computed(() => Math.max(1, ...(s.value?.daily.map(d => Math.max(d.made, d.joined)) ?? [1])))
// Fixed numeric format (Türkiye time), same in every language and never reordered by RTL
const fmtDate = (ts: number) => new Date(ts).toLocaleString('sv-SE', { timeZone: 'Europe/Istanbul' }).slice(5, 16)
const finishRate = computed(() => s.value && s.value.joined ? Math.round((s.value.done / s.value.joined) * 100) : null)

useHead({ title: () => `${t('admin.challenges')} · PromptjiCode Interview`, meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <div class="pt-2">
    <AdminNav />

    <div class="mb-4 flex items-center justify-between gap-3">
      <h1 class="text-xl font-bold">{{ t('admin.challenges') }}</h1>
      <button type="button" class="rounded-lg border border-white/15 px-3 py-1.5 text-sm font-bold text-sand transition hover:text-cream disabled:opacity-50" :disabled="status === 'pending'" @click="reload">{{ t('challenge.refresh') }}</button>
    </div>

    <template v-if="s">
      <!-- Totals -->
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div v-for="card in [
          { label: t('admin.chMade'), value: s.made, sub: t('admin.chWeek', { n: s.week }) },
          { label: t('admin.chOpen'), value: s.openNow },
          { label: t('admin.chJoined'), value: s.joined, sub: s.made ? t('admin.chPerChallenge', { n: (s.joined / s.made).toFixed(1) }) : '' },
          { label: t('admin.chDone'), value: s.done, sub: finishRate == null ? '' : `${finishRate}%` },
        ]" :key="card.label" class="min-w-0 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <div class="text-sm text-sand">{{ card.label }}</div>
          <div class="mt-1 font-mono text-2xl font-bold" dir="ltr">{{ card.value }}</div>
          <div v-if="card.sub" class="mt-0.5 text-xs text-sand" dir="auto">{{ card.sub }}</div>
        </div>
      </div>

      <!-- Daily: made and joined -->
      <section class="mt-6 rounded-2xl border border-white/10 bg-white/[0.03] p-4">
        <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 class="font-bold">{{ t('admin.last14') }}</h2>
          <div class="flex gap-3 text-xs text-sand">
            <span class="flex items-center gap-1.5"><i class="size-2.5 rounded-sm bg-caramel" />{{ t('admin.chMade') }}</span>
            <span class="flex items-center gap-1.5"><i class="size-2.5 rounded-sm bg-good" />{{ t('admin.chJoined') }}</span>
          </div>
        </div>
        <div class="flex h-32 items-end gap-1.5" dir="ltr">
          <div v-for="d in s.daily" :key="d.date" class="flex h-full flex-1 items-end justify-center gap-0.5" :title="`${d.date}: ${d.made} / ${d.joined}`">
            <div class="w-1/2 rounded-t bg-caramel/80" :style="{ height: `${(d.made / maxDaily) * 100}%`, minHeight: d.made ? '4px' : '1px' }" />
            <div class="w-1/2 rounded-t bg-good/80" :style="{ height: `${(d.joined / maxDaily) * 100}%`, minHeight: d.joined ? '4px' : '1px' }" />
          </div>
        </div>
        <div class="mt-2 flex justify-between font-mono text-[10px] text-sand" dir="ltr">
          <span>{{ s.daily[0]?.date.slice(5) }}</span><span>{{ s.daily.at(-1)?.date.slice(5) }}</span>
        </div>
      </section>

      <div class="mt-6 grid items-start gap-4 sm:grid-cols-2">
        <section class="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <h2 class="mb-3 font-bold">{{ t('admin.perLevel') }}</h2>
          <p v-if="!s.byTrack.length" class="text-sm text-sand">{{ t('admin.noData') }}</p>
          <ul class="grid gap-2">
            <li v-for="l in s.byTrack" :key="`${l.track}-${l.level}`" class="flex items-center justify-between gap-3 text-sm">
              <span class="min-w-0"><bdi>{{ t(`tracks.${l.track}.name`) }}</bdi> · <bdi>{{ t(`levels.${l.level}.name`) }}</bdi></span>
              <span class="shrink-0 font-mono text-cream">{{ l.n }}</span>
            </li>
          </ul>
        </section>
        <section class="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
          <h2 class="mb-3 font-bold">{{ t('admin.chScores') }}</h2>
          <ul class="grid gap-2 text-sm">
            <li class="flex justify-between"><span class="text-sand">{{ t('admin.avgScore') }}</span><span class="font-mono" dir="ltr">{{ s.avgPct == null ? '–' : `${s.avgPct}%` }}</span></li>
            <li class="flex justify-between"><span class="text-sand">{{ t('admin.chHidden') }}</span><span class="font-mono">{{ s.hidden }}</span></li>
          </ul>
        </section>
      </div>

      <!-- Latest challenges -->
      <section class="mt-6">
        <h2 class="mb-3 font-bold">{{ t('admin.chRecent') }}</h2>
        <p v-if="!s.recent.length" class="text-sm text-sand">{{ t('admin.empty') }}</p>
        <ul v-else class="grid grid-cols-[minmax(0,1fr)] gap-2">
          <li v-for="c in s.recent" :key="c.code">
            <NuxtLink :to="localePath(`/c/${c.code}`)" class="grid gap-2 rounded-2xl border border-white/10 bg-white/[0.03] p-4 transition hover:border-white/25 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div class="min-w-0">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="truncate font-bold" dir="auto">{{ c.title || c.code.toUpperCase() }}</span>
                  <span class="rounded-full px-2 py-0.5 text-[11px] font-bold" :class="c.status === 'open' ? 'bg-good/15 text-good' : c.status === 'soon' ? 'bg-caramel/15 text-caramel' : 'bg-white/10 text-sand'">
                    {{ c.status === 'open' ? t('challenge.statusOpen') : c.status === 'soon' ? t('challenge.statusSoon') : t('challenge.statusClosed') }}
                  </span>
                </div>
                <p class="mt-1 text-xs text-sand">
                  <bdi>{{ t(`tracks.${c.track}.name`) }}</bdi> · <bdi>{{ t(`levels.${c.level}.name`) }}</bdi> · {{ c.count }}×{{ c.minutes }}′
                  <template v-if="c.host"> · <bdi>{{ c.host }}</bdi></template>
                  · <span dir="ltr" class="font-mono">{{ fmtDate(c.createdAt) }}</span>
                </p>
              </div>
              <div class="flex gap-4 text-sm">
                <span><b class="font-mono">{{ c.started }}</b> <span class="text-sand">{{ t('admin.chStarted') }}</span></span>
                <span><b class="font-mono">{{ c.done }}</b> <span class="text-sand">{{ t('admin.chFinished') }}</span></span>
                <span v-if="c.avgPct != null" class="text-sand">{{ t('admin.avgScore') }} <b class="font-mono text-cream" dir="ltr">{{ c.avgPct }}%</b></span>
              </div>
            </NuxtLink>
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>
