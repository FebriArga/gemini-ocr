<script lang="ts">
  import { goto } from '$app/navigation';
  import ConfidenceBar from '$lib/components/ConfidenceBar.svelte';
  import type { PageData } from './$types';

  export let data: PageData;

  let { filters } = data;
  let loading = false;
  let nextCursor = data.nextCursor;
  let rows = [...data.items];

  $: items = rows;

  function statusPill(status: string): string {
    switch (status) {
      case 'reviewed':
        return 'bg-green-100 text-green-800';
      case 'processing':
        return 'bg-brand-100 text-brand-700';
      case 'needs_attention':
        return 'bg-amber-100 text-amber-800';
      case 'failed':
        return 'bg-red-100 text-red-800';
      default:
        return 'bg-neutral-100 text-neutral-700';
    }
  }

  function fmtMoney(total: number | null, currency: string | null): string {
    if (total === null) return '—';
    const c = currency ?? '';
    return `${c} ${total.toFixed(2)}`.trim();
  }
  function fmtDate(d: string | null, fallback: number): string {
    if (d) return d;
    return new Date(fallback * 1000).toISOString().slice(0, 10);
  }
  function relative(ts: number): string {
    const s = Math.floor(Date.now() / 1000 - ts);
    if (s < 60) return `${s}s ago`;
    if (s < 3600) return `${Math.floor(s / 60)}m ago`;
    if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
    return `${Math.floor(s / 86400)}d ago`;
  }

  let timer: ReturnType<typeof setTimeout> | null = null;
  function applyFilters() {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      const p = new URLSearchParams();
      if (filters.from) p.set('from', filters.from);
      if (filters.to) p.set('to', filters.to);
      if (filters.vendor) p.set('vendor', filters.vendor);
      if (filters.q) p.set('q', filters.q);
      if (filters.status) p.set('status', filters.status);
      goto(`/documents?${p.toString()}`, { keepFocus: true, replaceState: true });
    }, 250);
  }

  function clearFilters() {
    filters = { from: undefined, to: undefined, vendor: undefined, q: undefined, status: '' };
    goto('/documents');
  }

  async function loadMore() {
    if (!nextCursor || loading) return;
    loading = true;
    const p = new URLSearchParams();
    p.set('cursor', String(nextCursor));
    if (filters.from) p.set('from', filters.from);
    if (filters.to) p.set('to', filters.to);
    if (filters.vendor) p.set('vendor', filters.vendor);
    if (filters.q) p.set('q', filters.q);
    if (filters.status) p.set('status', filters.status);
    try {
      const res = await fetch(`/api/documents?${p.toString()}`);
      if (res.ok) {
        const body = (await res.json()) as typeof data;
        rows = [...rows, ...body.items];
        nextCursor = body.nextCursor;
      }
    } finally {
      loading = false;
    }
  }
</script>

<section class="space-y-4">
  <div class="flex items-center justify-between">
    <h1 class="text-xl font-semibold tracking-tight">Documents</h1>
    <div class="flex gap-2">
      <a class="btn-secondary" href="/api/export/csv?{new URLSearchParams(Object.entries(filters).filter(([, v]) => !!v) as [string, string][]).toString()}">Export CSV</a>
      <a href="/upload" class="btn-primary">Upload</a>
    </div>
  </div>

  <div class="grid grid-cols-1 gap-3 rounded-lg border border-neutral-200 bg-white p-3 sm:grid-cols-5">
    <input class="input" placeholder="Search…" bind:value={filters.q} on:input={applyFilters} />
    <input class="input" placeholder="Vendor" bind:value={filters.vendor} on:input={applyFilters} />
    <input
      class="input"
      type="date"
      title="Uploaded on or after"
      aria-label="Uploaded from"
      bind:value={filters.from}
      on:change={applyFilters}
    />
    <input
      class="input"
      type="date"
      title="Uploaded on or before"
      aria-label="Uploaded to"
      bind:value={filters.to}
      on:change={applyFilters}
    />
    <select class="input" bind:value={filters.status} on:change={applyFilters}>
      <option value="">All statuses</option>
      <option value="processing">Processing</option>
      <option value="extracted">Extracted</option>
      <option value="reviewed">Reviewed</option>
      <option value="needs_attention">Needs attention</option>
      <option value="failed">Failed</option>
    </select>
  </div>

  <div class="flex items-center justify-between text-xs">
    <span class="text-neutral-500">{items.length} row{items.length === 1 ? '' : 's'}</span>
    <button class="text-brand-700 hover:underline" on:click={clearFilters}>Clear filters</button>
  </div>

  {#if items.length === 0}
    <div class="rounded-lg border border-dashed border-neutral-300 p-10 text-center">
      <p class="text-sm text-neutral-600">No documents match these filters.</p>
      <a href="/upload" class="btn-primary mt-3 inline-flex">Upload your first document</a>
    </div>
  {:else}
    <div class="overflow-x-auto rounded-lg border border-neutral-200 bg-white">
      <table class="w-full text-sm">
        <thead class="text-left text-xs uppercase text-neutral-500">
          <tr>
            <th class="px-3 py-2">Vendor</th>
            <th class="px-3 py-2">Date</th>
            <th class="px-3 py-2">Total</th>
            <th class="px-3 py-2">Items</th>
            <th class="px-3 py-2">Status</th>
            <th class="px-3 py-2">Confidence</th>
            <th class="px-3 py-2">Uploaded</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-neutral-200">
          {#each items as item (item.id)}
            <tr class="hover:bg-neutral-50">
              <td class="px-3 py-2">
                <a class="font-medium text-brand-700 hover:underline" href="/review/{item.id}">
                  {item.vendor ?? item.original_filename}
                </a>
              </td>
              <td class="px-3 py-2 text-neutral-600">{fmtDate(item.invoice_date, item.created_at)}</td>
              <td class="px-3 py-2 tabular-nums">{fmtMoney(item.total, item.currency)}</td>
              <td class="px-3 py-2 tabular-nums">{item.items_count || '—'}</td>
              <td class="px-3 py-2">
                <span class="pill {statusPill(item.status)}">{item.status}</span>
              </td>
              <td class="px-3 py-2"><ConfidenceBar value={item.doc_confidence} /></td>
              <td class="px-3 py-2 text-neutral-500" title={new Date(item.created_at * 1000).toISOString()}>
                {relative(item.created_at)}
              </td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
    {#if nextCursor}
      <div class="flex justify-center">
        <button class="btn-secondary" on:click={loadMore} disabled={loading}>
          {loading ? 'Loading…' : 'Load more'}
        </button>
      </div>
    {/if}
  {/if}
</section>
