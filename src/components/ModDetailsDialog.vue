<script setup lang="ts">
import { computed, onMounted, ref } from "vue";
import { Box, Check, Code2, Copy, ExternalLink, Link2, TriangleAlert } from "lucide-vue-next";
import AppDialog from "./AppDialog.vue";
import { api, type ModDetails, type ModView } from "@/lib/api";
import { ago, agoUnix, bytes, hideImg, SOURCE_LABEL, STATE } from "@/lib/format";
import { richText } from "@/lib/richText";
import { errorText, toast } from "@/lib/toast";

/** What a mod is: pictures, description and its page. The list's own facts show at once; the rest comes from its source. */
const props = defineProps<{ mod: ModView }>();
const emit = defineEmits<{ close: [] }>();

const details = ref<ModDetails | null>(null);
const error = ref("");
const picked = ref(0);
const copied = ref(false);

async function load() {
  error.value = "";
  try {
    details.value = await api.details(props.mod.id);
  } catch (e) {
    error.value = errorText(e);
  }
}
onMounted(load);

const pictures = computed(() => details.value?.pictures ?? []);
/** Thunderstore only has small square icons: too small for the big picture */
const hero = computed(() => pictures.value[picked.value]?.full || (props.mod.source === "thunderstore" ? "" : props.mod.thumbUrl));
const summary = computed(() => details.value?.summary || props.mod.summary);
const body = computed(() => (details.value?.description ? richText(details.value) : ""));
const facts = computed(() => {
  const m = props.mod;
  const d = details.value;
  return [
    ["Author", m.author],
    ["Version", m.version],
    ["Size", bytes(m.fileSize)],
    ["Downloads", d?.downloads?.toLocaleString("en")],
    ["Mod updated", d?.updated ? agoUnix(d.updated) : ""],
    ["Added to the list", `${ago(m.addedAt)} by ${m.addedBy}`],
    ["Installed here", m.state === "outdated" ? m.localVersion : ""],
    ["Tags", d?.tags.join(", ")],
  ].filter((f) => f[1]);
});

const open = (url: string) => void api.openUrl(url).catch((e) => toast.error(errorText(e)));

/** Links in the description open in the browser, never in the app's own window. */
function onLink(e: MouseEvent) {
  const a = (e.target as Element).closest("a");
  if (!a) return;
  e.preventDefault();
  const url = a.getAttribute("href");
  if (url) open(url);
}

async function copy() {
  try {
    await navigator.clipboard.writeText(props.mod.pageUrl);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch (e) {
    toast.error(errorText(e));
  }
}
</script>

<template>
  <AppDialog :title="mod.name" :width="760" @close="emit('close')">
    <div class="details">
      <div v-if="hero">
        <img :key="hero" class="details-hero" :src="hero" alt="" @error="hideImg" />
        <div v-if="pictures.length > 1" class="details-pictures">
          <button v-for="(p, i) in pictures" :key="p.full" class="mod-thumb" :class="{ active: i === picked }" :aria-label="`Picture ${i + 1}`" :aria-pressed="i === picked" @click="picked = i">
            <img :src="p.thumb || p.full" alt="" loading="lazy" @error="hideImg" />
          </button>
        </div>
      </div>

      <div class="row" style="gap: 14px; align-items: flex-start">
        <span v-if="!hero" class="mod-thumb details-icon">
          <Code2 v-if="mod.target === 'code'" /><Box v-else />
          <img v-if="mod.thumbUrl" :src="mod.thumbUrl" alt="" @error="hideImg" />
        </span>
        <div class="stack" style="gap: 10px; flex: 1; min-width: 0">
          <div class="row" style="flex-wrap: wrap">
            <span class="chip">{{ SOURCE_LABEL[mod.source] }}</span>
            <span class="chip"><Code2 v-if="mod.target === 'code'" /><Box v-else /> {{ mod.target === "code" ? "Code" : "Content" }}</span>
            <span class="badge" :data-state="STATE[mod.state].state"><span class="dot" />{{ STATE[mod.state].label }}</span>
          </div>
          <p v-if="summary" class="selectable">{{ summary }}</p>
        </div>
      </div>

      <div v-if="mod.pageUrl" class="inset details-url">
        <Link2 />
        <span class="selectable ellipsis" style="flex: 1" :title="mod.pageUrl">{{ mod.pageUrl }}</span>
        <button class="btn btn-sm" @click="copy"><Check v-if="copied" /><Copy v-else /> {{ copied ? "Copied" : "Copy" }}</button>
        <button class="btn btn-sm btn-primary" @click="open(mod.pageUrl)"><ExternalLink /> {{ mod.source === "link" ? "Open link" : `Open on ${SOURCE_LABEL[mod.source]}` }}</button>
      </div>

      <dl class="details-facts selectable">
        <div v-for="[label, value] in facts" :key="label!">
          <dt>{{ label }}</dt>
          <dd>{{ value }}</dd>
        </div>
        <div v-if="details?.homepage">
          <dt>Website</dt>
          <dd><a :href="details.homepage" @click="onLink" @auxclick="onLink">{{ details.homepage.replace(/^https?:\/\/(www\.)?/, "") }}</a></dd>
        </div>
      </dl>

      <div v-if="error" class="row hint">
        <TriangleAlert :size="16" style="flex-shrink: 0; color: var(--status-orange)" />
        <span class="selectable" style="flex: 1">Couldn't load the description. {{ error }}</span>
        <button class="btn btn-sm" @click="load">Retry</button>
      </div>
      <div v-else-if="!details" class="stack" role="status" aria-label="Loading the description">
        <span class="skeleton-line" /><span class="skeleton-line" /><span class="skeleton-line" style="width: 60%" />
      </div>
      <!-- sanitized in richText -->
      <div v-else-if="body" class="rich selectable" @click="onLink" @auxclick="onLink" v-html="body" />
    </div>
  </AppDialog>
</template>
