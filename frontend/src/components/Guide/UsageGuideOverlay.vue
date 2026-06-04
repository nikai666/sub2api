<template>
  <Teleport to="body">
    <transition
      name="usage-guide"
      @before-leave="prepareLeaveToEntry"
      @after-leave="notifyEntryBump"
    >
      <div
        v-if="show"
        class="fixed inset-0 z-[100000050] bg-gray-950/70 p-3 backdrop-blur-sm md:p-6"
        role="dialog"
        aria-modal="true"
        :aria-label="t('usageGuide.title')"
      >
        <div
          class="mx-auto flex h-full max-h-[900px] w-full max-w-5xl overflow-hidden rounded-2xl bg-white shadow-2xl ring-1 ring-black/10 dark:bg-dark-900 dark:ring-white/10"
        >
          <aside class="hidden w-56 border-r border-gray-200 bg-gray-50 p-4 dark:border-dark-700 dark:bg-dark-950 md:block">
            <div class="mb-6">
              <div class="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-600 text-white">
                <Icon name="book" size="md" />
              </div>
              <h2 class="mt-3 text-lg font-semibold text-gray-900 dark:text-white">
                {{ t('usageGuide.title') }}
              </h2>
              <p class="mt-1 text-sm text-gray-500 dark:text-gray-400">
                {{ t('usageGuide.subtitle') }}
              </p>
            </div>

            <div class="space-y-2">
              <button
                v-for="tab in tabs"
                :key="tab.mode"
                type="button"
                class="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors"
                :class="activeMode === tab.mode
                  ? 'bg-white text-primary-700 shadow-sm ring-1 ring-primary-100 dark:bg-dark-800 dark:text-primary-300 dark:ring-primary-900/40'
                  : 'text-gray-600 hover:bg-white hover:text-gray-900 dark:text-gray-400 dark:hover:bg-dark-800 dark:hover:text-white'"
                @click="selectMode(tab.mode)"
              >
                <Icon :name="tab.icon" size="sm" />
                {{ tab.label }}
              </button>
            </div>
          </aside>

          <div class="flex min-w-0 flex-1 flex-col">
            <header class="border-b border-gray-200 px-4 py-4 dark:border-dark-700 md:px-6">
              <div class="flex items-start justify-between gap-3">
                <div class="min-w-0">
                  <p class="text-xs font-semibold uppercase tracking-wide text-primary-600 dark:text-primary-300">
                    {{ t(activeStep.eyebrowKey) }}
                  </p>
                  <h2 class="mt-1 text-xl font-semibold text-gray-900 dark:text-white">
                    {{ t(activeStep.titleKey) }}
                  </h2>
                </div>
                <div class="flex items-center gap-2">
                  <button
                    v-for="tab in tabs"
                    :key="tab.mode"
                    type="button"
                    class="rounded-lg px-3 py-1.5 text-sm font-medium transition-colors md:hidden"
                    :class="activeMode === tab.mode
                      ? 'bg-primary-50 text-primary-700 dark:bg-primary-900/30 dark:text-primary-300'
                      : 'text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-dark-800'"
                    @click="selectMode(tab.mode)"
                  >
                    {{ tab.shortLabel }}
                  </button>
                  <button
                    type="button"
                    class="rounded-lg p-2 text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-700 dark:hover:bg-dark-800 dark:hover:text-gray-200"
                    :title="t('common.close')"
                    @click="closeGuide"
                  >
                    <Icon name="x" size="md" />
                  </button>
                </div>
              </div>

              <div class="mt-5 grid grid-cols-3 gap-3">
                <button
                  v-for="(step, index) in activeSteps"
                  :key="step.id"
                  type="button"
                  class="group min-w-0 text-left"
                  @click="goStep(index)"
                >
                  <div class="flex items-center gap-2">
                    <span
                      class="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full border text-sm font-semibold transition-colors"
                      :class="index < currentStepIndex
                        ? 'border-green-500 bg-green-500 text-white'
                        : index === currentStepIndex
                          ? 'border-primary-500 bg-primary-500 text-white'
                          : 'border-gray-200 bg-white text-gray-500 group-hover:border-primary-200 dark:border-dark-600 dark:bg-dark-800 dark:text-gray-400'"
                    >
                      <Icon v-if="index < currentStepIndex" name="check" size="sm" />
                      <span v-else>{{ index + 1 }}</span>
                    </span>
                    <div
                      v-if="index < activeSteps.length - 1"
                      class="h-0.5 min-w-4 flex-1 rounded-full transition-colors"
                      :class="index < currentStepIndex ? 'bg-green-500' : 'bg-gray-200 dark:bg-dark-700'"
                    />
                  </div>
                  <div class="mt-2 hidden sm:block">
                    <div
                      class="truncate text-sm font-medium"
                      :class="index === currentStepIndex ? 'text-gray-900 dark:text-white' : 'text-gray-500 dark:text-gray-400'"
                    >
                      {{ t(step.navTitleKey) }}
                    </div>
                    <div class="truncate text-xs text-gray-400 dark:text-gray-500">
                      {{ t(step.navHintKey) }}
                    </div>
                  </div>
                </button>
              </div>
            </header>

            <main class="min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-6">
              <section
                v-if="activeStep.kind === 'intro'"
                class="grid min-h-full gap-6 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-center"
              >
                <div class="space-y-4">
                  <img
                    class="aspect-[23/14] w-full rounded-2xl border border-gray-200 bg-gray-50 object-cover shadow-sm dark:border-dark-700 dark:bg-dark-950"
                    :src="activeTab.imageUrl"
                    :alt="t(activeTab.productKey)"
                  />
                </div>

                <div class="space-y-4">
                  <div class="text-sm font-medium text-gray-500 dark:text-gray-400">
                    {{ t('usageGuide.recommended') }}
                  </div>
                  <h3 class="text-2xl font-semibold text-gray-900 dark:text-white">
                    {{ t(activeTab.productKey) }}
                  </h3>
                  <p class="text-sm leading-6 text-gray-600 dark:text-gray-400">
                    {{ t(activeTab.descriptionKey) }}
                  </p>
                  <ul v-if="activeTab.advantageKeys.length > 0" class="space-y-2">
                    <li
                      v-for="advantageKey in activeTab.advantageKeys"
                      :key="advantageKey"
                      class="flex gap-2 text-sm leading-6 text-gray-600 dark:text-gray-400"
                    >
                      <Icon name="checkCircle" size="sm" class="mt-1 flex-shrink-0 text-primary-600 dark:text-primary-300" />
                      <span>{{ t(advantageKey) }}</span>
                    </li>
                  </ul>
                  <button type="button" class="btn btn-primary w-full justify-center sm:w-auto" @click="nextStep">
                    {{ t('usageGuide.next') }}
                    <Icon name="arrowRight" size="sm" class="ml-2" />
                  </button>
                </div>
              </section>

              <section v-else class="mx-auto flex min-h-full max-w-2xl items-center">
                <div class="w-full rounded-2xl border border-gray-200 bg-white p-5 shadow-sm dark:border-dark-700 dark:bg-dark-900 md:p-6">
                  <div class="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 dark:bg-primary-900/30 dark:text-primary-300">
                    <Icon :name="activeStep.icon" size="lg" />
                  </div>
                  <h3 class="mt-4 text-2xl font-semibold text-gray-900 dark:text-white">
                    {{ t(activeStep.titleKey) }}
                  </h3>
                  <p class="mt-3 text-sm leading-7 text-gray-600 dark:text-gray-400">
                    {{ t(activeStep.bodyKey) }}
                  </p>

                  <div
                    v-if="activeStep.infoKey"
                    class="mt-4 rounded-xl border border-primary-100 bg-primary-50 p-4 text-sm leading-6 text-primary-900 dark:border-primary-900/50 dark:bg-primary-900/20 dark:text-primary-100"
                  >
                    {{ t(activeStep.infoKey) }}
                  </div>

                  <div
                    v-if="activeStep.id === 'download' && activeMode === 'ccswitch'"
                    class="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900 dark:border-amber-900/50 dark:bg-amber-900/20 dark:text-amber-100"
                  >
                    <div class="flex gap-3">
                      <svg
                        class="mt-0.5 h-6 w-6 flex-shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path d="M7 21L11 3M13 21L17 3" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                        <path d="M8.2 15H14.7M9.2 10.5H15.7M10.2 6H16.7" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
                      </svg>
                      <div>
                        <div class="font-medium">{{ t('usageGuide.steps.githubNetworkHint') }}</div>
                        <div class="mt-1">
                          {{ t('usageGuide.steps.ccswitchDetectedSystem', { system: detectedCcsSystem, suffix: detectedCcsSuffix }) }}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div class="mt-5 flex flex-col gap-3 sm:flex-row">
                    <a
                      v-if="activeStep.action === 'download'"
                      class="btn btn-primary justify-center"
                      :href="activeTab.downloadUrl"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Icon name="externalLink" size="sm" class="mr-2" />
                      {{ t('usageGuide.openDownloadPage') }}
                    </a>
                    <button
                      v-if="activeStep.action === 'download'"
                      type="button"
                      class="btn btn-secondary justify-center"
                      @click="nextStep"
                    >
                      <Icon name="check" size="sm" class="mr-2" />
                      {{ t('usageGuide.installedContinue') }}
                    </button>
                    <button
                      v-else-if="activeStep.action === 'create-key'"
                      type="button"
                      class="btn btn-primary justify-center"
                      @click="goCreateKey"
                    >
                      <Icon name="key" size="sm" class="mr-2" />
                      {{ t('usageGuide.createKey') }}
                    </button>
                    <button
                      v-else
                      type="button"
                      class="btn btn-primary justify-center"
                      @click="nextStep"
                    >
                      {{ t('usageGuide.next') }}
                      <Icon name="arrowRight" size="sm" class="ml-2" />
                    </button>
                  </div>
                </div>
              </section>
            </main>

            <footer class="flex flex-col gap-3 border-t border-gray-200 px-4 py-3 dark:border-dark-700 sm:flex-row sm:items-center sm:justify-between md:px-6">
              <div class="flex w-full justify-end gap-2">
                <button type="button" class="btn btn-secondary" @click="skipGuide">
                  {{ t('usageGuide.skip') }}
                </button>
                <button
                  v-if="currentStepIndex > 0"
                  type="button"
                  class="btn btn-secondary"
                  @click="previousStep"
                >
                  {{ t('common.back') }}
                </button>
              </div>
            </footer>
          </div>
        </div>
      </div>
    </transition>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import Icon from '@/components/icons/Icon.vue'
import { type UsageGuideMode } from '@/utils/usageGuide'
import cherryStudioGuideImage from '@/assets/guide/cherry-studio-guide.svg'
import ccSwitchGuideImage from '@/assets/guide/cc-switch-guide.svg'

type GuideIconName = 'chatBubble' | 'terminal' | 'externalLink' | 'key' | 'upload' | 'checkCircle'
type GuideStepId = 'intro' | 'download' | 'create-key'

interface GuideStep {
  id: GuideStepId
  kind: 'intro' | 'action'
  icon: GuideIconName
  eyebrowKey: string
  navTitleKey: string
  navHintKey: string
  titleKey: string
  bodyKey: string
  infoKey?: string
  action?: 'download' | 'create-key'
}

interface GuideTab {
  mode: UsageGuideMode
  icon: 'chatBubble' | 'terminal'
  label: string
  shortLabel: string
  productKey: string
  descriptionKey: string
  advantageKeys: string[]
  downloadUrl: string
  imageUrl: string
}

const props = defineProps<{
  show: boolean
  initialMode?: UsageGuideMode
}>()

const emit = defineEmits<{
  close: []
  skip: []
}>()

const router = useRouter()
const { t } = useI18n()

const activeMode = ref<UsageGuideMode>('cherry')
const currentStepIndex = ref(0)
const leaveTransformOrigin = ref('50% 50%')
const leaveTransform = ref('scale(0.94)')

const tabs = computed<GuideTab[]>(() => [
  {
    mode: 'cherry',
    icon: 'chatBubble',
    label: t('usageGuide.tabs.chat'),
    shortLabel: t('usageGuide.tabs.chatShort'),
    productKey: 'usageGuide.cherry.product',
    descriptionKey: 'usageGuide.cherry.description',
    advantageKeys: ['usageGuide.cherry.advantages.chat', 'usageGuide.cherry.advantages.models'],
    downloadUrl: 'https://cherry-ai.com/download',
    imageUrl: cherryStudioGuideImage
  },
  {
    mode: 'ccswitch',
    icon: 'terminal',
    label: t('usageGuide.tabs.coding'),
    shortLabel: t('usageGuide.tabs.codingShort'),
    productKey: 'usageGuide.ccswitch.product',
    descriptionKey: 'usageGuide.ccswitch.description',
    advantageKeys: [
      'usageGuide.ccswitch.advantages.unified',
      'usageGuide.ccswitch.advantages.clients',
      'usageGuide.ccswitch.advantages.routing',
      'usageGuide.ccswitch.advantages.fallback'
    ],
    downloadUrl: 'https://github.com/farion1231/cc-switch/releases/latest',
    imageUrl: ccSwitchGuideImage
  }
])

const activeTab = computed(() => tabs.value.find((tab) => tab.mode === activeMode.value) || tabs.value[0])

const detectedCcsDownload = computed(() => {
  if (typeof navigator === 'undefined') {
    return { systemKey: 'unknown', suffix: '.msi / .dmg / .deb / .AppImage' }
  }
  const ua = navigator.userAgent.toLowerCase()
  const platform = (navigator.platform || '').toLowerCase()
  const isArm = ua.includes('arm64') || ua.includes('aarch64') || platform.includes('arm')
  if (ua.includes('windows') || platform.includes('win')) {
    return { systemKey: 'windows', suffix: 'Windows.msi' }
  }
  if (ua.includes('mac os') || platform.includes('mac')) {
    return { systemKey: 'macos', suffix: 'macOS.dmg' }
  }
  if (ua.includes('linux') || platform.includes('linux')) {
    return { systemKey: 'linux', suffix: isArm ? 'Linux-arm64.AppImage / .deb' : 'Linux-x86_64.AppImage / .deb' }
  }
  return { systemKey: 'unknown', suffix: '.msi / .dmg / .deb / .AppImage' }
})

const detectedCcsSystem = computed(() => t(`usageGuide.systems.${detectedCcsDownload.value.systemKey}`))
const detectedCcsSuffix = computed(() => detectedCcsDownload.value.suffix)

const activeSteps = computed<GuideStep[]>(() => {
  const product = activeMode.value === 'cherry' ? 'cherry' : 'ccswitch'
  return [
    {
      id: 'intro',
      kind: 'intro',
      icon: activeMode.value === 'cherry' ? 'chatBubble' : 'terminal',
      eyebrowKey: 'usageGuide.steps.introEyebrow',
      navTitleKey: `usageGuide.steps.${product}IntroNav`,
      navHintKey: 'usageGuide.steps.introNavHint',
      titleKey: `usageGuide.${product}.title`,
      bodyKey: `usageGuide.${product}.description`
    },
    {
      id: 'download',
      kind: 'action',
      icon: 'externalLink',
      eyebrowKey: 'usageGuide.steps.downloadEyebrow',
      navTitleKey: `usageGuide.steps.${product}DownloadNav`,
      navHintKey: 'usageGuide.steps.downloadNavHint',
      titleKey: `usageGuide.steps.${product}DownloadTitle`,
      bodyKey: `usageGuide.steps.${product}DownloadBody`,
      infoKey: 'usageGuide.steps.downloadPageHint',
      action: 'download'
    },
    {
      id: 'create-key',
      kind: 'action',
      icon: 'key',
      eyebrowKey: 'usageGuide.steps.createKeyEyebrow',
      navTitleKey: 'usageGuide.steps.createKeyNav',
      navHintKey: 'usageGuide.steps.createKeyNavHint',
      titleKey: 'usageGuide.steps.createKeyTitle',
      bodyKey: 'usageGuide.steps.createKeyBody',
      infoKey: 'usageGuide.steps.keyConceptTimed',
      action: 'create-key'
    }
  ]
})

const activeStep = computed(() => activeSteps.value[currentStepIndex.value] || activeSteps.value[0])

watch(
  () => props.show,
  (show) => {
    if (show) {
      activeMode.value = props.initialMode === 'ccswitch' ? 'ccswitch' : 'cherry'
      currentStepIndex.value = 0
    }
  }
)

function selectMode(mode: UsageGuideMode) {
  activeMode.value = mode
  currentStepIndex.value = 0
}

function goStep(index: number) {
  currentStepIndex.value = Math.max(0, Math.min(index, activeSteps.value.length - 1))
}

function nextStep() {
  if (currentStepIndex.value < activeSteps.value.length - 1) {
    currentStepIndex.value += 1
  }
}

function previousStep() {
  if (currentStepIndex.value > 0) {
    currentStepIndex.value -= 1
  }
}

function closeGuide() {
  emit('close')
}

function skipGuide() {
  emit('skip')
}

async function goCreateKey() {
  window.dispatchEvent(new CustomEvent('usage-guide:create-key'))
  emit('close')
  await router.push({
    path: '/keys',
    query: {
      guide: activeMode.value,
      action: 'create'
    }
  })
}

function notifyEntryBump() {
  window.dispatchEvent(new CustomEvent('usage-guide:entry-bump'))
}

function prepareLeaveToEntry(element: Element) {
  const overlay = element as HTMLElement
  const target = document.querySelector('[data-usage-guide-entry]')
  if (!(target instanceof HTMLElement)) {
    leaveTransformOrigin.value = '50% 50%'
    leaveTransform.value = 'scale(0.94)'
    return
  }

  const overlayRect = overlay.getBoundingClientRect()
  const targetRect = target.getBoundingClientRect()
  const originX = targetRect.left + targetRect.width / 2 - overlayRect.left
  const originY = targetRect.top + targetRect.height / 2 - overlayRect.top
  const translateX = targetRect.left + targetRect.width / 2 - (overlayRect.left + overlayRect.width / 2)
  const translateY = targetRect.top + targetRect.height / 2 - (overlayRect.top + overlayRect.height / 2)
  leaveTransformOrigin.value = `${originX}px ${originY}px`
  leaveTransform.value = `translate(${translateX}px, ${translateY}px) scale(0.04)`
}
</script>

<style scoped>
.usage-guide-enter-active,
.usage-guide-leave-active {
  transition: opacity 0.36s ease, transform 0.36s cubic-bezier(0.22, 1, 0.36, 1);
}

.usage-guide-enter-from,
.usage-guide-leave-to {
  opacity: 0;
  transform-origin: v-bind(leaveTransformOrigin);
}

.usage-guide-enter-from {
  transform: scale(0.98);
}

.usage-guide-leave-to {
  transform: v-bind(leaveTransform);
}

</style>
