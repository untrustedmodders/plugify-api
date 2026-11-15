<script setup lang="ts">
import { ArrowUpRight, Check, FileText } from 'lucide-vue-next'
import { useDocStore } from '~/lib/docStore'

// One API card on the home page: official, the user's own or community
defineProps<{
  manifest: { url: string; name: string; description: string; icon?: string; author?: string };
}>()

const store = useDocStore()
const { openApi } = useDocNavigation()

function countOf(url: string) {
  const doc = store.docs[url]
  if (!doc) return undefined
  const contents = Object.values(doc)
    .filter(content => Object.keys(content.methods).length + Object.keys(content.classes).length > 0)
  // Delegates and enums are collected per group, so one used in several groups is counted once
  const unique = (pick: (content: typeof contents[number]) => object) =>
    new Set(contents.flatMap(content => Object.keys(pick(content)))).size
  const line = (parts: string[]) => parts.filter(part => !part.startsWith('0 ')).join(' · ')
  // Two lines on every card, the second one even when empty, so the counts line up across a row
  return [
    line([plural(contents.length, 'group'), plural(unique(content => content.methods), 'method')]),
    line([
      plural(unique(content => content.classes), 'class', 'classes'),
      plural(unique(content => content.enumerators), 'enum'),
      plural(unique(content => content.delegates), 'delegate'),
    ]),
  ]
}

const plural = (count: number, word: string, words = `${word}s`) => `${count} ${count === 1 ? word : words}`
</script>

<template>
  <button
      type="button"
      class="group relative flex flex-col gap-2 rounded-lg border bg-card p-4 text-left text-foreground transition-colors hover:bg-muted/50"
      :class="manifest.url === store.selectedDocUrl && 'border-primary'"
      @click="openApi(manifest.url)"
  >
    <Check v-if="manifest.url === store.selectedDocUrl" :size="14" class="absolute right-3 top-3 text-primary" />
    <ArrowUpRight v-else :size="14" class="absolute right-3 top-3 text-muted-foreground transition-colors group-hover:text-foreground" />
    <div class="flex items-center gap-2 pr-5">
      <Icon v-if="manifest.icon" :name="manifest.icon" :size="18" class="shrink-0" />
      <FileText v-else :size="18" class="shrink-0" />
      <!-- text-foreground: some themes (Plugify) mute card-foreground like descriptions -->
      <div class="truncate font-semibold text-foreground">{{ manifest.name }}</div>
    </div>
    <p v-if="manifest.author" class="-mt-1 text-xs text-muted-foreground">by {{ manifest.author }}</p>
    <p class="line-clamp-2 text-[13px] leading-snug text-muted-foreground [overflow-wrap:anywhere]">{{ manifest.description }}</p>
    <!-- Kept while the manifest is not loaded, empty, so every card has the same height -->
    <div class="mt-auto pt-2 text-xs text-muted-foreground">
      <p v-for="(line, index) in countOf(manifest.url) ?? ['', '']" :key="index" class="truncate">{{ line || '\u00a0' }}</p>
    </div>
  </button>
</template>
