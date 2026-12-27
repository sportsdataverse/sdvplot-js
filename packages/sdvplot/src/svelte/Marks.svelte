<svelte:options namespace="svg" />

<script lang="ts">
  // Internal: the images of a LogoMark or HeadshotMark, drawn once layerchart has loaded (its chart context is read
  // here, during this component's setup inside the chart).
  import {
    type HeadshotMarkProps,
    type LayerChart,
    type LogoMarkProps,
    markImages,
    PLACEHOLDER_OPACITY,
    RING_PX,
  } from "../svelte-core.js";

  let {
    lc,
    kind,
    options,
  }: { lc: LayerChart; kind: "logo" | "wordmark" | "headshot"; options: LogoMarkProps | HeadshotMarkProps } = $props();
  // svelte-ignore state_referenced_locally
  const ctx = lc.getChartContext(); // once, at setup: a context is only readable then (lc never changes)
  const images = $derived(markImages(ctx, kind, options));
</script>

{#each images as m (m.key)}
  {#if m.face}
    {@const { id, cx, cy, r, tint, ring } = m.face}
    <clipPath {id}><circle {cx} {cy} {r} /></clipPath>
    {#if tint}<circle {cx} {cy} {r} fill={tint} fill-opacity={PLACEHOLDER_OPACITY} opacity={m.attrs.opacity} data-sdv-id={m.attrs["data-sdv-id"]} />{/if}
    <image {...m.attrs} />
    {#if ring}<circle {cx} {cy} {r} fill="none" stroke={ring} stroke-width={RING_PX} opacity={m.attrs.opacity} data-sdv-id={m.attrs["data-sdv-id"]} />{/if}
  {:else}
    <image {...m.attrs} />
  {/if}
{/each}
