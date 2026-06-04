<template>
  <!-- Custom Home Content: Full Page Mode -->
  <div v-if="homeContent" class="min-h-screen">
    <!-- iframe mode -->
    <iframe
      v-if="isHomeContentUrl"
      :src="homeContent.trim()"
      class="h-screen w-full border-0"
      allowfullscreen
    ></iframe>
    <!-- HTML mode - SECURITY: homeContent is admin-only setting, XSS risk is acceptable -->
    <div v-else v-html="homeContent"></div>
  </div>

  <!-- Default Home Page -->
  <div
    v-else
    class="relative flex min-h-screen flex-col overflow-hidden bg-slate-50 text-slate-900 dark:bg-dark-950 dark:text-white"
  >
    <div class="pointer-events-none absolute inset-0 overflow-hidden">
      <div
        class="absolute left-1/2 top-0 h-[520px] w-[780px] -translate-x-1/2 rounded-full bg-primary-400/20 blur-3xl"
      ></div>
      <div class="absolute -left-32 top-64 h-96 w-96 rounded-full bg-cyan-400/10 blur-3xl"></div>
      <div class="absolute -right-32 bottom-20 h-96 w-96 rounded-full bg-violet-400/10 blur-3xl"></div>
      <div
        class="absolute inset-0 bg-[radial-gradient(circle_at_top,rgba(20,184,166,0.16),transparent_34%),linear-gradient(rgba(15,23,42,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(15,23,42,0.035)_1px,transparent_1px)] bg-[size:auto,72px_72px,72px_72px] dark:bg-[radial-gradient(circle_at_top,rgba(20,184,166,0.18),transparent_34%),linear-gradient(rgba(255,255,255,0.045)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.045)_1px,transparent_1px)]"
      ></div>
    </div>

    <!-- Header -->
    <header class="relative z-20 px-6 py-4">
      <nav class="mx-auto flex max-w-7xl items-center justify-between">
        <router-link to="/home" class="flex items-center gap-3">
          <div class="h-10 w-10 overflow-hidden rounded-xl shadow-md">
            <img :src="siteLogo || '/logo.png'" alt="Logo" class="h-full w-full object-contain" />
          </div>
          <span class="hidden text-sm font-semibold text-gray-900 dark:text-white sm:inline">
            {{ siteName }}
          </span>
        </router-link>

        <div class="flex items-center gap-3">
          <LocaleSwitcher />

          <a
            v-if="docUrl"
            :href="docUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:text-dark-400 dark:hover:bg-dark-800 dark:hover:text-white"
            :title="t('home.viewDocs')"
          >
            <Icon name="book" size="md" />
          </a>

          <button
            class="rounded-lg p-2 text-gray-500 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:text-dark-400 dark:hover:bg-dark-800 dark:hover:text-white"
            :title="isDark ? t('home.switchToLight') : t('home.switchToDark')"
            @click="toggleTheme"
          >
            <Icon v-if="isDark" name="sun" size="md" />
            <Icon v-else name="moon" size="md" />
          </button>

          <router-link
            v-if="isAuthenticated"
            :to="dashboardPath"
            class="inline-flex items-center gap-1.5 rounded-full bg-gray-900 py-1 pl-1 pr-2.5 transition-colors hover:bg-gray-800 dark:bg-gray-800 dark:hover:bg-gray-700"
          >
            <span
              class="flex h-5 w-5 items-center justify-center rounded-full bg-gradient-to-br from-primary-400 to-primary-600 text-[10px] font-semibold text-white"
            >
              {{ userInitial }}
            </span>
            <span class="text-xs font-medium text-white">{{ t('home.dashboard') }}</span>
            <Icon name="externalLink" size="xs" class="text-gray-400" />
          </router-link>
          <router-link
            v-else
            to="/login"
            class="inline-flex items-center rounded-full bg-gray-900 px-3 py-1 text-xs font-medium text-white transition-colors hover:bg-gray-800 dark:bg-gray-800 dark:hover:bg-gray-700"
          >
            {{ t('home.login') }}
          </router-link>
        </div>
      </nav>
    </header>

    <main class="relative z-10 flex-1 px-6 pb-16 pt-10 md:pt-16">
      <div class="mx-auto max-w-7xl">
        <!-- Hero -->
        <section class="grid items-center gap-10 lg:grid-cols-[1.02fr_0.98fr] lg:gap-14">
          <div>
            <div
              class="mb-5 inline-flex items-center gap-2 rounded-full border border-primary-200 bg-white/80 px-4 py-2 text-sm font-medium text-primary-700 shadow-sm backdrop-blur dark:border-primary-800/70 dark:bg-dark-900/70 dark:text-primary-300"
            >
              <Icon name="sparkles" size="sm" />
              <span>{{ t('home.hero.eyebrow') }}</span>
            </div>
            <h1
              class="max-w-3xl text-4xl font-black tracking-tight text-slate-950 dark:text-white md:text-6xl lg:text-7xl"
            >
              {{ t('home.hero.titlePrefix') }}
              <span class="bg-gradient-to-r from-primary-500 via-cyan-500 to-violet-500 bg-clip-text text-transparent">
                {{ t('home.hero.titleHighlight') }}
              </span>
            </h1>
            <p class="mt-6 max-w-2xl text-lg leading-8 text-slate-600 dark:text-dark-300 md:text-xl">
              {{ t('home.hero.description', { siteName }) }}
            </p>
            <p v-if="siteSubtitle" class="mt-3 max-w-2xl text-sm text-slate-500 dark:text-dark-400">
              {{ siteSubtitle }}
            </p>
            <div class="mt-8 flex flex-col gap-3 sm:flex-row">
              <router-link
                :to="primaryCtaPath"
                class="inline-flex items-center justify-center rounded-2xl bg-slate-950 px-6 py-3 text-sm font-semibold text-white shadow-xl shadow-primary-500/20 transition hover:-translate-y-0.5 hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-dark-100"
              >
                {{ isAuthenticated ? t('home.hero.primaryAuthed') : t('home.hero.primaryGuest') }}
                <Icon name="arrowRight" size="sm" class="ml-2" :stroke-width="2" />
              </router-link>
              <a
                v-if="docUrl"
                :href="docUrl"
                target="_blank"
                rel="noopener noreferrer"
                class="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white/80 px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-primary-300 hover:text-primary-700 dark:border-dark-700 dark:bg-dark-900/70 dark:text-dark-200 dark:hover:border-primary-700"
              >
                {{ t('home.hero.secondary') }}
              </a>
              <router-link
                v-else
                to="/key-usage"
                class="inline-flex items-center justify-center rounded-2xl border border-slate-200 bg-white/80 px-6 py-3 text-sm font-semibold text-slate-700 shadow-sm backdrop-blur transition hover:-translate-y-0.5 hover:border-primary-300 hover:text-primary-700 dark:border-dark-700 dark:bg-dark-900/70 dark:text-dark-200 dark:hover:border-primary-700"
              >
                {{ t('home.hero.usageQuery') }}
              </router-link>
            </div>
            <div class="mt-8 grid max-w-2xl gap-3 sm:grid-cols-3">
              <div
                v-for="metric in heroMetrics"
                :key="metric.label"
                class="rounded-2xl border border-white/70 bg-white/70 p-4 shadow-sm backdrop-blur dark:border-dark-800 dark:bg-dark-900/70"
              >
                <div class="text-xl font-black text-slate-950 dark:text-white">{{ metric.value }}</div>
                <div class="mt-1 text-xs font-medium text-slate-500 dark:text-dark-400">{{ metric.label }}</div>
              </div>
            </div>
          </div>

          <div class="relative">
            <div
              class="absolute -inset-6 rounded-[2rem] bg-gradient-to-br from-primary-500/20 via-cyan-500/10 to-violet-500/20 blur-2xl"
            ></div>
            <div
              class="relative overflow-hidden rounded-[2rem] border border-white/70 bg-white/85 p-5 shadow-2xl shadow-slate-950/10 backdrop-blur-xl dark:border-dark-700/80 dark:bg-dark-900/85 dark:shadow-black/30"
            >
              <div class="mb-5 flex items-center justify-between">
                <div>
                  <p class="text-xs font-semibold uppercase tracking-[0.28em] text-primary-600 dark:text-primary-400">
                    {{ t('home.importPanel.eyebrow') }}
                  </p>
                  <h2 class="mt-1 text-xl font-bold text-slate-950 dark:text-white">
                    {{ t('home.importPanel.title') }}
                  </h2>
                </div>
                <div class="rounded-2xl bg-primary-500/10 p-3 text-primary-600 dark:text-primary-300">
                  <Icon name="bolt" size="lg" />
                </div>
              </div>

              <div class="rounded-2xl border border-slate-200 bg-slate-950 p-4 text-white shadow-inner dark:border-dark-700">
                <div class="mb-3 flex items-center justify-between text-xs text-slate-400">
                  <span>API Key</span>
                  <span>{{ t('home.importPanel.ready') }}</span>
                </div>
                <div class="flex items-center gap-2 rounded-xl bg-white/10 px-3 py-2 font-mono text-sm">
                  <Icon name="key" size="sm" class="text-primary-300" />
                  <span>sk-verygoodai-••••••••••••</span>
                </div>
              </div>

              <div class="mt-4 grid gap-3 sm:grid-cols-2">
                <div
                  v-for="client in importClients"
                  :key="client.name"
                  class="group rounded-2xl border border-slate-200 bg-white p-4 transition hover:-translate-y-1 hover:border-primary-300 hover:shadow-lg dark:border-dark-700 dark:bg-dark-800/80 dark:hover:border-primary-700"
                >
                  <div class="mb-4 flex items-center justify-between">
                    <div class="flex items-center gap-3">
                      <div :class="client.badgeClass">
                        {{ client.initial }}
                      </div>
                      <div>
                        <div class="font-semibold text-slate-950 dark:text-white">{{ client.name }}</div>
                        <div class="text-xs text-slate-500 dark:text-dark-400">{{ client.scene }}</div>
                      </div>
                    </div>
                    <Icon name="externalLink" size="sm" class="text-slate-400 transition group-hover:text-primary-500" />
                  </div>
                  <p class="text-sm leading-6 text-slate-600 dark:text-dark-300">{{ client.description }}</p>
                </div>
              </div>

              <div class="mt-4 rounded-2xl border border-primary-200 bg-primary-50 p-4 dark:border-primary-900/70 dark:bg-primary-950/30">
                <div class="flex items-start gap-3">
                  <Icon name="gift" size="md" class="mt-0.5 text-primary-600 dark:text-primary-300" />
                  <div>
                    <div class="font-semibold text-primary-900 dark:text-primary-100">
                      {{ t('home.importPanel.offerTitle') }}
                    </div>
                    <p class="mt-1 text-sm leading-6 text-primary-800/80 dark:text-primary-200/80">
                      {{ t('home.importPanel.offerDescription') }}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <!-- Selling points -->
        <section class="mt-16 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          <div
            v-for="item in highlights"
            :key="item.title"
            class="rounded-3xl border border-white/70 bg-white/75 p-6 shadow-sm backdrop-blur transition hover:-translate-y-1 hover:shadow-xl hover:shadow-primary-500/10 dark:border-dark-800 dark:bg-dark-900/75"
          >
            <div :class="item.iconClass">
              <Icon :name="item.icon" size="lg" />
            </div>
            <h3 class="mt-5 text-lg font-bold text-slate-950 dark:text-white">{{ item.title }}</h3>
            <p class="mt-2 text-sm leading-6 text-slate-600 dark:text-dark-300">{{ item.description }}</p>
          </div>
        </section>

        <!-- Workflow -->
        <section class="mt-20 grid gap-6 lg:grid-cols-[0.85fr_1.15fr]">
          <div class="rounded-[2rem] border border-white/70 bg-slate-950 p-8 text-white shadow-2xl shadow-slate-950/20 dark:border-dark-800">
            <div class="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-primary-200">
              {{ t('home.workflow.badge') }}
            </div>
            <h2 class="mt-5 text-3xl font-black">{{ t('home.workflow.title') }}</h2>
            <p class="mt-4 leading-7 text-slate-300">{{ t('home.workflow.description') }}</p>
            <router-link
              :to="primaryCtaPath"
              class="mt-8 inline-flex items-center rounded-2xl bg-white px-5 py-3 text-sm font-semibold text-slate-950 transition hover:bg-primary-50"
            >
              {{ t('home.workflow.button') }}
              <Icon name="arrowRight" size="sm" class="ml-2" :stroke-width="2" />
            </router-link>
          </div>
          <div class="grid gap-4 md:grid-cols-3">
            <div
              v-for="step in workflowSteps"
              :key="step.number"
              class="rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-sm backdrop-blur dark:border-dark-800 dark:bg-dark-900/75"
            >
              <div
                class="mb-5 flex h-11 w-11 items-center justify-center rounded-2xl bg-primary-500 text-sm font-black text-white shadow-lg shadow-primary-500/30"
              >
                {{ step.number }}
              </div>
              <h3 class="text-lg font-bold text-slate-950 dark:text-white">{{ step.title }}</h3>
              <p class="mt-2 text-sm leading-6 text-slate-600 dark:text-dark-300">{{ step.description }}</p>
            </div>
          </div>
        </section>

        <!-- Client cards -->
        <section class="mt-20">
          <div class="mb-8 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p class="text-sm font-semibold uppercase tracking-[0.24em] text-primary-600 dark:text-primary-400">
                {{ t('home.clients.eyebrow') }}
              </p>
              <h2 class="mt-3 text-3xl font-black text-slate-950 dark:text-white md:text-4xl">
                {{ t('home.clients.title') }}
              </h2>
            </div>
            <p class="max-w-2xl text-sm leading-6 text-slate-600 dark:text-dark-300">
              {{ t('home.clients.description') }}
            </p>
          </div>
          <div class="grid gap-5 lg:grid-cols-2">
            <div
              v-for="client in clientCards"
              :key="client.title"
              class="overflow-hidden rounded-[2rem] border border-white/70 bg-white/80 shadow-sm backdrop-blur dark:border-dark-800 dark:bg-dark-900/75"
            >
              <div :class="client.headerClass">
                <div class="flex items-center gap-3">
                  <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 text-xl font-black text-white">
                    {{ client.initial }}
                  </div>
                  <div>
                    <h3 class="text-xl font-black text-white">{{ client.title }}</h3>
                    <p class="text-sm text-white/80">{{ client.subtitle }}</p>
                  </div>
                </div>
              </div>
              <div class="p-6">
                <ul class="space-y-3">
                  <li
                    v-for="point in client.points"
                    :key="point"
                    class="flex gap-3 text-sm leading-6 text-slate-600 dark:text-dark-300"
                  >
                    <Icon name="checkCircle" size="sm" class="mt-1 shrink-0 text-primary-500" />
                    <span>{{ point }}</span>
                  </li>
                </ul>
                <router-link
                  :to="client.path"
                  class="mt-6 inline-flex items-center text-sm font-semibold text-primary-600 hover:text-primary-700 dark:text-primary-300"
                >
                  {{ client.action }}
                  <Icon name="arrowRight" size="sm" class="ml-1" :stroke-width="2" />
                </router-link>
              </div>
            </div>
          </div>
        </section>

        <!-- Supported Providers -->
        <section
          class="mt-20 rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-sm backdrop-blur dark:border-dark-800 dark:bg-dark-900/75 md:p-8"
        >
          <div class="mb-8 text-center">
            <h2 class="mb-3 text-2xl font-black text-gray-900 dark:text-white">
              {{ t('home.providers.title') }}
            </h2>
            <p class="text-sm text-gray-600 dark:text-dark-400">
              {{ t('home.providers.description') }}
            </p>
          </div>

          <div class="flex flex-wrap items-center justify-center gap-4">
            <div
              class="flex items-center gap-2 rounded-xl border border-primary-200 bg-white/60 px-5 py-3 ring-1 ring-primary-500/20 backdrop-blur-sm dark:border-primary-800 dark:bg-dark-800/60"
            >
              <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-orange-400 to-orange-500">
                <span class="text-xs font-bold text-white">C</span>
              </div>
              <span class="text-sm font-medium text-gray-700 dark:text-dark-200">{{ t('home.providers.claude') }}</span>
              <span class="rounded bg-primary-100 px-1.5 py-0.5 text-[10px] font-medium text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
                {{ t('home.providers.supported') }}
              </span>
            </div>

            <div
              class="flex items-center gap-2 rounded-xl border border-primary-200 bg-white/60 px-5 py-3 ring-1 ring-primary-500/20 backdrop-blur-sm dark:border-primary-800 dark:bg-dark-800/60"
            >
              <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-green-500 to-green-600">
                <span class="text-xs font-bold text-white">G</span>
              </div>
              <span class="text-sm font-medium text-gray-700 dark:text-dark-200">GPT</span>
              <span class="rounded bg-primary-100 px-1.5 py-0.5 text-[10px] font-medium text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
                {{ t('home.providers.supported') }}
              </span>
            </div>

            <div
              class="flex items-center gap-2 rounded-xl border border-primary-200 bg-white/60 px-5 py-3 ring-1 ring-primary-500/20 backdrop-blur-sm dark:border-primary-800 dark:bg-dark-800/60"
            >
              <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-blue-500 to-blue-600">
                <span class="text-xs font-bold text-white">G</span>
              </div>
              <span class="text-sm font-medium text-gray-700 dark:text-dark-200">{{ t('home.providers.gemini') }}</span>
              <span class="rounded bg-primary-100 px-1.5 py-0.5 text-[10px] font-medium text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
                {{ t('home.providers.supported') }}
              </span>
            </div>

            <div
              class="flex items-center gap-2 rounded-xl border border-primary-200 bg-white/60 px-5 py-3 ring-1 ring-primary-500/20 backdrop-blur-sm dark:border-primary-800 dark:bg-dark-800/60"
            >
              <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-rose-500 to-pink-600">
                <span class="text-xs font-bold text-white">A</span>
              </div>
              <span class="text-sm font-medium text-gray-700 dark:text-dark-200">{{ t('home.providers.antigravity') }}</span>
              <span class="rounded bg-primary-100 px-1.5 py-0.5 text-[10px] font-medium text-primary-600 dark:bg-primary-900/30 dark:text-primary-400">
                {{ t('home.providers.supported') }}
              </span>
            </div>

            <div
              class="flex items-center gap-2 rounded-xl border border-gray-200/50 bg-white/40 px-5 py-3 opacity-60 backdrop-blur-sm dark:border-dark-700/50 dark:bg-dark-800/40"
            >
              <div class="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-gray-500 to-gray-600">
                <span class="text-xs font-bold text-white">+</span>
              </div>
              <span class="text-sm font-medium text-gray-700 dark:text-dark-200">{{ t('home.providers.more') }}</span>
              <span class="rounded bg-gray-100 px-1.5 py-0.5 text-[10px] font-medium text-gray-500 dark:bg-dark-700 dark:text-dark-400">
                {{ t('home.providers.soon') }}
              </span>
            </div>
          </div>
        </section>

        <section
          class="mt-16 overflow-hidden rounded-[2rem] bg-gradient-to-r from-slate-950 via-primary-950 to-slate-950 p-8 text-white shadow-2xl shadow-primary-950/20 md:p-10"
        >
          <div class="grid gap-8 md:grid-cols-[1fr_auto] md:items-center">
            <div>
              <div class="mb-3 inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-primary-100">
                <Icon name="fire" size="sm" />
                {{ t('home.finalCta.badge') }}
              </div>
              <h2 class="text-3xl font-black md:text-4xl">{{ t('home.finalCta.title') }}</h2>
              <p class="mt-3 max-w-3xl leading-7 text-slate-300">{{ t('home.finalCta.description') }}</p>
            </div>
            <router-link
              :to="primaryCtaPath"
              class="inline-flex items-center justify-center rounded-2xl bg-white px-6 py-3 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5 hover:bg-primary-50"
            >
              {{ isAuthenticated ? t('home.finalCta.authedButton') : t('home.finalCta.guestButton') }}
              <Icon name="arrowRight" size="sm" class="ml-2" :stroke-width="2" />
            </router-link>
          </div>
        </section>
      </div>
    </main>

    <footer class="relative z-10 border-t border-gray-200/50 px-6 py-8 dark:border-dark-800/50">
      <div class="mx-auto flex max-w-7xl flex-col items-center justify-center gap-4 text-center sm:flex-row sm:text-left">
        <p class="text-sm text-gray-500 dark:text-dark-400">
          &copy; {{ currentYear }} {{ siteName }}. {{ t('home.footer.allRightsReserved') }}
        </p>
        <div class="flex items-center gap-4">
          <a
            v-if="docUrl"
            :href="docUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="text-sm text-gray-500 transition-colors hover:text-gray-700 dark:text-dark-400 dark:hover:text-white"
          >
            {{ t('home.docs') }}
          </a>
          <a
            :href="githubUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="text-sm text-gray-500 transition-colors hover:text-gray-700 dark:text-dark-400 dark:hover:text-white"
          >
            GitHub
          </a>
        </div>
      </div>
    </footer>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuthStore, useAppStore } from '@/stores'
import LocaleSwitcher from '@/components/common/LocaleSwitcher.vue'
import Icon from '@/components/icons/Icon.vue'

const { t } = useI18n()

const authStore = useAuthStore()
const appStore = useAppStore()

const siteName = computed(() => appStore.cachedPublicSettings?.site_name || appStore.siteName || 'Sub2API')
const siteLogo = computed(() => appStore.cachedPublicSettings?.site_logo || appStore.siteLogo || '')
const siteSubtitle = computed(() => appStore.cachedPublicSettings?.site_subtitle || 'AI API Gateway Platform')
const docUrl = computed(() => appStore.cachedPublicSettings?.doc_url || appStore.docUrl || '')
const homeContent = computed(() => appStore.cachedPublicSettings?.home_content || '')

const isHomeContentUrl = computed(() => {
  const content = homeContent.value.trim()
  return content.startsWith('http://') || content.startsWith('https://')
})

const isDark = ref(document.documentElement.classList.contains('dark'))
const githubUrl = 'https://github.com/Wei-Shaw/sub2api'

const isAuthenticated = computed(() => authStore.isAuthenticated)
const isAdmin = computed(() => authStore.isAdmin)
const dashboardPath = computed(() => (isAdmin.value ? '/admin/dashboard' : '/dashboard'))
const primaryCtaPath = computed(() => {
  if (!isAuthenticated.value) return '/register'
  return isAdmin.value ? '/admin/dashboard' : '/keys'
})
const userInitial = computed(() => {
  const user = authStore.user
  if (!user || !user.email) return ''
  return user.email.charAt(0).toUpperCase()
})
const currentYear = computed(() => new Date().getFullYear())

const heroMetrics = computed(() => [
  { value: t('home.metrics.importValue'), label: t('home.metrics.importLabel') },
  { value: t('home.metrics.guideValue'), label: t('home.metrics.guideLabel') },
  { value: t('home.metrics.offerValue'), label: t('home.metrics.offerLabel') }
])

const importClients = computed(() => [
  {
    name: 'Cherry Studio',
    initial: 'C',
    scene: t('home.importPanel.cherryScene'),
    description: t('home.importPanel.cherryDescription'),
    badgeClass:
      'flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-pink-500 to-rose-500 text-sm font-black text-white shadow-lg shadow-pink-500/20'
  },
  {
    name: 'CC Switch',
    initial: 'CC',
    scene: t('home.importPanel.ccScene'),
    description: t('home.importPanel.ccDescription'),
    badgeClass:
      'flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-xs font-black text-white shadow-lg shadow-cyan-500/20'
  }
])

const highlights = computed(() => [
  {
    icon: 'download',
    iconClass:
      'flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-primary-500 to-cyan-500 text-white shadow-lg shadow-primary-500/25',
    title: t('home.highlights.import.title'),
    description: t('home.highlights.import.description')
  },
  {
    icon: 'book',
    iconClass:
      'flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-violet-500 to-purple-600 text-white shadow-lg shadow-violet-500/25',
    title: t('home.highlights.guide.title'),
    description: t('home.highlights.guide.description')
  },
  {
    icon: 'dollar',
    iconClass:
      'flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-amber-500 to-orange-500 text-white shadow-lg shadow-amber-500/25',
    title: t('home.highlights.price.title'),
    description: t('home.highlights.price.description')
  },
  {
    icon: 'gift',
    iconClass:
      'flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-pink-600 text-white shadow-lg shadow-rose-500/25',
    title: t('home.highlights.offer.title'),
    description: t('home.highlights.offer.description')
  }
] as const)

const workflowSteps = computed(() => [
  {
    number: '01',
    title: t('home.workflow.steps.download.title'),
    description: t('home.workflow.steps.download.description')
  },
  {
    number: '02',
    title: t('home.workflow.steps.key.title'),
    description: t('home.workflow.steps.key.description')
  },
  {
    number: '03',
    title: t('home.workflow.steps.import.title'),
    description: t('home.workflow.steps.import.description')
  }
])

const clientCards = computed(() => [
  {
    title: 'Cherry Studio',
    subtitle: t('home.clients.cherry.subtitle'),
    initial: 'C',
    headerClass: 'bg-gradient-to-br from-pink-500 via-rose-500 to-orange-500 p-6',
    points: [
      t('home.clients.cherry.points.chat'),
      t('home.clients.cherry.points.models'),
      t('home.clients.cherry.points.import')
    ],
    action: t('home.clients.cherry.action'),
    path: isAuthenticated.value ? '/keys?guide=cherry&action=create' : '/register'
  },
  {
    title: 'CC Switch',
    subtitle: t('home.clients.cc.subtitle'),
    initial: 'CC',
    headerClass: 'bg-gradient-to-br from-cyan-500 via-blue-600 to-violet-600 p-6',
    points: [
      t('home.clients.cc.points.codex'),
      t('home.clients.cc.points.routing'),
      t('home.clients.cc.points.import')
    ],
    action: t('home.clients.cc.action'),
    path: isAuthenticated.value ? '/keys?guide=ccswitch&action=create' : '/register'
  }
])

function toggleTheme() {
  isDark.value = !isDark.value
  document.documentElement.classList.toggle('dark', isDark.value)
  localStorage.setItem('theme', isDark.value ? 'dark' : 'light')
}

function initTheme() {
  const savedTheme = localStorage.getItem('theme')
  if (
    savedTheme === 'dark' ||
    (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)
  ) {
    isDark.value = true
    document.documentElement.classList.add('dark')
  }
}

onMounted(() => {
  initTheme()
  authStore.checkAuth()

  if (!appStore.publicSettingsLoaded) {
    appStore.fetchPublicSettings()
  }
})
</script>
