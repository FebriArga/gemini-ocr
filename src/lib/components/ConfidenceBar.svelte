<script lang="ts">
  export let value: number | null = 0; // 0..1
  $: pct = Math.round(Math.max(0, Math.min(1, value ?? 0)) * 100);
  $: color = pct >= 85 ? 'bg-green-500' : pct >= 50 ? 'bg-amber-500' : 'bg-red-500';
</script>

<div class="flex items-center gap-2">
  <div
    class="h-1.5 w-20 overflow-hidden rounded bg-neutral-200"
    role="progressbar"
    aria-valuenow={pct}
    aria-valuemin={0}
    aria-valuemax={100}
  >
    <div class="h-full {color}" style="width: {pct}%"></div>
  </div>
  <span class="text-xs tabular-nums text-neutral-600">{pct}%</span>
</div>
