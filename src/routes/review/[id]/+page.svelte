<script lang="ts">
  import { goto, invalidateAll } from '$app/navigation';
  import ConfidenceBar from '$lib/components/ConfidenceBar.svelte';
  import type { PageData } from './$types';

  export let data: PageData;

  type FieldKey = 'vendor' | 'invoice_date' | 'currency' | 'subtotal' | 'tax' | 'total';
  const HEADER_KEYS = ['vendor', 'invoice_date', 'currency'] as const satisfies readonly FieldKey[];
  const MONEY_KEYS = ['subtotal', 'tax', 'total'] as const satisfies readonly FieldKey[];

  interface FormItem {
    description: string;
    qty: string;
    unit_price: string;
    line_total: string;
  }
  interface FormState {
    vendor: string;
    invoice_date: string;
    currency: string;
    subtotal: string;
    tax: string;
    total: string;
    items: FormItem[];
  }

  function fieldValue(name: FieldKey): string {
    const f = data.fields[name];
    if (!f) return '';
    if (f.value_number !== null && f.value_number !== undefined) return String(f.value_number);
    return f.value_text ?? '';
  }

  function initForm(): FormState {
    return {
      vendor: fieldValue('vendor'),
      invoice_date: fieldValue('invoice_date'),
      currency: fieldValue('currency'),
      subtotal: fieldValue('subtotal'),
      tax: fieldValue('tax'),
      total: fieldValue('total'),
      items: data.items.map((it) => ({
        description: it.description ?? '',
        qty: it.qty !== null ? String(it.qty) : '',
        unit_price: it.unit_price !== null ? String(it.unit_price) : '',
        line_total: it.line_total !== null ? String(it.line_total) : ''
      }))
    };
  }

  let form: FormState = initForm();
  let initial = JSON.stringify(form);
  $: dirty = JSON.stringify(form) !== initial;

  let saving = false;
  let saveError: string | null = null;

  function fieldClass(name: FieldKey): string {
    const f = data.fields[name];
    if (!f || f.source === 'user') return '';
    const c = f.confidence ?? 0;
    if (f.needs_review || c < 0.5) return 'ring-red-300 border-red-300';
    if (c < 0.85) return 'ring-amber-300 border-amber-300';
    return '';
  }

  function fieldPill(name: FieldKey): { text: string; cls: string } | null {
    const f = data.fields[name];
    if (!f) return null;
    if (f.source === 'user') return { text: 'edited', cls: 'bg-neutral-100 text-neutral-700' };
    const c = f.confidence ?? 0;
    if (f.needs_review || c < 0.5)
      return { text: 'needs review', cls: 'bg-red-100 text-red-800' };
    if (c < 0.85) return { text: 'check', cls: 'bg-amber-100 text-amber-800' };
    return null;
  }

  function toNum(s: string): number | null {
    const t = s.trim();
    if (t === '') return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }

  function toStrOrNull(s: string): string | null {
    const t = s.trim();
    return t === '' ? null : t;
  }

  function addRow() {
    form.items = [...form.items, { description: '', qty: '', unit_price: '', line_total: '' }];
  }
  function removeRow(i: number) {
    form.items = form.items.filter((_, idx) => idx !== i);
  }

  function resetToAi() {
    const ai = data.aiFields as Record<string, { value_text: string | null; value_number: number | null } | undefined>;
    function read(k: FieldKey): string {
      const f = ai[k];
      if (!f) return '';
      if (f.value_number !== null && f.value_number !== undefined) return String(f.value_number);
      return f.value_text ?? '';
    }
    form = {
      vendor: read('vendor'),
      invoice_date: read('invoice_date'),
      currency: read('currency'),
      subtotal: read('subtotal'),
      tax: read('tax'),
      total: read('total'),
      items: form.items // items only have one source; don't auto-restore here
    };
  }

  async function save() {
    saving = true;
    saveError = null;
    try {
      const payload = {
        vendor: toStrOrNull(form.vendor),
        invoice_date: toStrOrNull(form.invoice_date),
        currency: toStrOrNull(form.currency)?.toUpperCase() ?? null,
        subtotal: toNum(form.subtotal),
        tax: toNum(form.tax),
        total: toNum(form.total),
        items: form.items.map((it) => ({
          description: toStrOrNull(it.description),
          qty: toNum(it.qty),
          unit_price: toNum(it.unit_price),
          line_total: toNum(it.line_total)
        }))
      };
      const res = await fetch(`/api/documents/${data.document.id}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'If-Match': String(data.document.updated_at)
        },
        body: JSON.stringify(payload)
      });
      if (res.status === 409) {
        throw new Error('Document was modified elsewhere — please reload.');
      }
      if (!res.ok) {
        const body = (await res.json().catch(() => ({ error: `http_${res.status}` }))) as {
          error?: string;
        };
        throw new Error(body.error || `http_${res.status}`);
      }
      initial = JSON.stringify(form);
      await invalidateAll();
    } catch (e) {
      saveError = e instanceof Error ? e.message : 'save_failed';
    } finally {
      saving = false;
    }
  }

  async function reextract() {
    const res = await fetch(`/api/documents/${data.document.id}/reextract`, { method: 'POST' });
    if (res.ok) {
      await invalidateAll();
      form = initForm();
      initial = JSON.stringify(form);
    }
  }

  async function del() {
    if (!confirm('Delete this document?')) return;
    const res = await fetch(`/api/documents/${data.document.id}`, { method: 'DELETE' });
    if (res.ok) goto('/documents');
  }

  function onBeforeUnload(e: BeforeUnloadEvent) {
    if (dirty) {
      e.preventDefault();
      e.returnValue = '';
    }
  }

  // SSR-safe: only attach in browser
  $: if (typeof window !== 'undefined') {
    window.removeEventListener('beforeunload', onBeforeUnload);
    if (dirty) window.addEventListener('beforeunload', onBeforeUnload);
  }

  $: warnings = (data.document.warnings ? (JSON.parse(data.document.warnings) as string[]) : []);
  $: needsAttention = data.document.status === 'needs_attention';
</script>

<section class="space-y-4">
  <div class="flex items-center justify-between">
    <div>
      <a href="/documents" class="text-sm text-brand-700 hover:underline">← Documents</a>
      <h1 class="text-xl font-semibold tracking-tight">Review document</h1>
    </div>
    <div class="flex items-center gap-2">
      <ConfidenceBar value={data.document.doc_confidence} />
      <button class="btn-secondary" on:click={reextract}>Re-extract</button>
      <button class="btn-secondary text-red-700" on:click={del}>Delete</button>
    </div>
  </div>

  {#if needsAttention}
    <div class="rounded-md border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      We couldn't read this document confidently. Was it a receipt or invoice? You can still fix and save the fields manually, or delete this upload.
    </div>
  {/if}

  {#if data.document.status === 'failed'}
    <div class="rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900">
      Extraction failed: <code>{data.document.error_message ?? 'unknown'}</code>.
      <button class="ml-2 underline" on:click={reextract}>Retry</button>
    </div>
  {/if}

  <div class="grid gap-4 lg:grid-cols-2">
    <!-- Viewer -->
    <div class="overflow-hidden rounded-lg border border-neutral-200 bg-white">
      {#if data.document.mime === 'application/pdf'}
        <iframe
          src={data.fileUrl}
          title="Uploaded PDF document"
          class="block h-[640px] w-full border-0"
        ></iframe>
        <div class="border-t border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-600">
          PDF not showing? <a class="text-brand-700 underline" href={data.fileUrl} target="_blank" rel="noopener">Open in new tab</a>.
        </div>
      {:else}
        <img src={data.fileUrl} alt="document" class="block w-full" />
      {/if}
    </div>

    <!-- Form -->
    <form class="space-y-3" on:submit|preventDefault={save}>
      {#each HEADER_KEYS as key}
        {@const p = fieldPill(key)}
        <label class="block">
          <span class="text-sm font-medium text-neutral-700">{key.replace('_', ' ')}</span>
          <div class="mt-1 flex items-center gap-2">
            {#if key === 'invoice_date'}
              <input class="input {fieldClass(key)}" type="date" bind:value={form[key]} />
            {:else if key === 'currency'}
              <input
                class="input uppercase {fieldClass(key)}"
                bind:value={form[key]}
                maxlength="3"
                placeholder="USD"
              />
            {:else}
              <input class="input {fieldClass(key)}" bind:value={form[key]} />
            {/if}
            {#if p}
              <span class="pill {p.cls}">{p.text}</span>
            {/if}
          </div>
        </label>
      {/each}

      <div class="grid grid-cols-3 gap-3">
        {#each MONEY_KEYS as key}
          {@const p = fieldPill(key)}
          <label class="block">
            <span class="text-sm font-medium text-neutral-700">{key}</span>
            <div class="mt-1 flex items-center gap-2">
              <input
                class="input {fieldClass(key)}"
                inputmode="decimal"
                bind:value={form[key]}
              />
              {#if p}
                <span class="pill {p.cls}">{p.text}</span>
              {/if}
            </div>
          </label>
        {/each}
      </div>

      <div>
        <div class="mb-2 flex items-center justify-between">
          <h2 class="text-sm font-medium text-neutral-700">Line items</h2>
          <button type="button" class="btn-secondary text-xs" on:click={addRow}>+ Add row</button>
        </div>
        {#if form.items.length === 0}
          <p class="text-sm text-neutral-500">No items.</p>
        {:else}
          <table class="w-full text-sm">
            <thead class="text-left text-xs uppercase text-neutral-500">
              <tr>
                <th class="py-1">Description</th>
                <th class="w-16 py-1">Qty</th>
                <th class="w-24 py-1">Unit</th>
                <th class="w-24 py-1">Total</th>
                <th class="w-8"></th>
              </tr>
            </thead>
            <tbody class="divide-y divide-neutral-200">
              {#each form.items as item, i (i)}
                <tr>
                  <td class="py-1 pr-2"><input class="input" bind:value={item.description} /></td>
                  <td class="py-1 pr-2"><input class="input" inputmode="decimal" bind:value={item.qty} /></td>
                  <td class="py-1 pr-2"><input class="input" inputmode="decimal" bind:value={item.unit_price} /></td>
                  <td class="py-1 pr-2"><input class="input" inputmode="decimal" bind:value={item.line_total} /></td>
                  <td class="py-1 text-right">
                    <button type="button" class="text-neutral-500 hover:text-red-700" on:click={() => removeRow(i)} aria-label="Remove row">×</button>
                  </td>
                </tr>
              {/each}
            </tbody>
          </table>
        {/if}
      </div>

      {#if saveError}
        <p class="text-sm text-red-600">Save failed: {saveError}</p>
      {/if}

      <div class="flex justify-end gap-2 pt-2">
        <button type="button" class="btn-secondary" on:click={resetToAi}>Reset to AI</button>
        <button type="submit" class="btn-primary" disabled={!dirty || saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  </div>
</section>
