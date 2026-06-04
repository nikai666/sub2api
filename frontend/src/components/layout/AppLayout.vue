<template>
  <div class="min-h-screen bg-gray-50 dark:bg-dark-950">
    <!-- Background Decoration -->
    <div class="pointer-events-none fixed inset-0 bg-mesh-gradient"></div>

    <!-- Sidebar -->
    <AppSidebar />

    <!-- Main Content Area -->
    <div
      class="relative min-h-screen transition-all duration-300"
      :class="[sidebarCollapsed ? 'lg:ml-[72px]' : 'lg:ml-64']"
    >
      <!-- Header -->
      <AppHeader />

      <!-- Main Content -->
      <main class="p-4 md:p-6 lg:p-8">
        <slot />
      </main>
    </div>

    <UsageGuideOverlay
      :show="showUsageGuide"
      :initial-mode="usageGuideInitialMode"
      @close="closeUsageGuide"
      @skip="closeUsageGuide"
    />
  </div>
</template>

<script setup lang="ts">
import '@/styles/onboarding.css'
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useAppStore } from '@/stores'
import { useAuthStore } from '@/stores/auth'
import { useOnboardingTour } from '@/composables/useOnboardingTour'
import { useOnboardingStore } from '@/stores/onboarding'
import AppSidebar from './AppSidebar.vue'
import AppHeader from './AppHeader.vue'
import UsageGuideOverlay from '@/components/Guide/UsageGuideOverlay.vue'
import { hasSeenUsageGuide, markUsageGuideSeen, type UsageGuideMode } from '@/utils/usageGuide'
import { useRoute } from 'vue-router'

const appStore = useAppStore()
const authStore = useAuthStore()
const sidebarCollapsed = computed(() => appStore.sidebarCollapsed)
const isAdmin = computed(() => authStore.user?.role === 'admin')
const showUsageGuide = ref(false)
const usageGuideInitialMode = ref<UsageGuideMode>('cherry')
const openingUsageGuideCreateKey = ref(false)
const route = useRoute()

const { replayTour } = useOnboardingTour({
  storageKey: isAdmin.value ? 'admin_guide' : 'user_guide',
  autoStart: true
})

const onboardingStore = useOnboardingStore()

function shouldAutoOpenUsageGuide() {
  const user = authStore.user
  const isCreatingGuidedKey = route.path === '/keys'
    && route.query.action === 'create'
    && (route.query.guide === 'cherry' || route.query.guide === 'ccswitch')
  return !!user && user.role !== 'admin' && !hasSeenUsageGuide(user.id) && !isCreatingGuidedKey
}

function openUsageGuide(event?: Event) {
  if (!authStore.user || authStore.user.role === 'admin') return
  const mode = event instanceof CustomEvent ? event.detail?.mode : null
  usageGuideInitialMode.value = mode === 'ccswitch' || mode === 'cherry' ? mode : 'cherry'
  showUsageGuide.value = true
}

function closeUsageGuide() {
  if (openingUsageGuideCreateKey.value) {
    openingUsageGuideCreateKey.value = false
    showUsageGuide.value = false
    return
  }
  if (authStore.user) {
    markUsageGuideSeen(authStore.user.id)
    window.dispatchEvent(new CustomEvent('usage-guide:seen'))
  }
  showUsageGuide.value = false
}

function handleUsageGuideCreateKey() {
  openingUsageGuideCreateKey.value = true
}

onMounted(() => {
  onboardingStore.setReplayCallback(replayTour)
  window.addEventListener('usage-guide:open', openUsageGuide)
  window.addEventListener('usage-guide:create-key', handleUsageGuideCreateKey)
  if (shouldAutoOpenUsageGuide()) {
    showUsageGuide.value = true
  }
})

watch(
  () => authStore.user?.id,
  () => {
    if (shouldAutoOpenUsageGuide()) {
      showUsageGuide.value = true
    }
  }
)

onBeforeUnmount(() => {
  window.removeEventListener('usage-guide:open', openUsageGuide)
  window.removeEventListener('usage-guide:create-key', handleUsageGuideCreateKey)
})

defineExpose({ replayTour })
</script>
