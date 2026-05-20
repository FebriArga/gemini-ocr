<script lang="ts">
  import { uploadOne, type UploadItem } from '$lib/uploader';

  let items: UploadItem[] = [];
  let dragging = false;
  let inputEl: HTMLInputElement;

  const ACCEPT = 'image/jpeg,image/png,application/pdf';

  function nextId() {
    return Math.random().toString(36).slice(2, 10);
  }

  function addFiles(files: FileList | File[]) {
    const next: UploadItem[] = [];
    for (const f of files) {
      next.push({
        id: nextId(),
        file: f,
        progress: 0,
        status: 'queued',
        documentId: null,
        error: null
      });
    }
    items = [...items, ...next];
    processQueue();
  }

  let processing = false;
  async function processQueue() {
    if (processing) return;
    processing = true;
    try {
      while (true) {
        const idx = items.findIndex((i) => i.status === 'queued');
        if (idx === -1) break;
        const id = items[idx].id;
        items[idx].status = 'uploading';
        items = items;
        try {
          const result = await uploadOne(items[idx].file, (p) => {
            const k = items.findIndex((i) => i.id === id);
            if (k !== -1) {
              items[k].progress = p;
              items = items;
            }
          });
          const k = items.findIndex((i) => i.id === id);
          if (k !== -1) {
            items[k].documentId = result.document_id;
            items[k].status = 'done';
            items[k].progress = 1;
            items = items;
          }
        } catch (err) {
          const k = items.findIndex((i) => i.id === id);
          if (k !== -1) {
            items[k].status = 'failed';
            items[k].error = err instanceof Error ? err.message : 'unknown_error';
            items = items;
          }
        }
      }
    } finally {
      processing = false;
    }
  }

  function retry(id: string) {
    const k = items.findIndex((i) => i.id === id);
    if (k === -1) return;
    items[k].status = 'queued';
    items[k].progress = 0;
    items[k].error = null;
    items = items;
    processQueue();
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    dragging = false;
    if (e.dataTransfer?.files) addFiles(e.dataTransfer.files);
  }

  function onPick(e: Event) {
    const t = e.target as HTMLInputElement;
    if (t.files) addFiles(t.files);
    t.value = '';
  }

  function humanSize(n: number): string {
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
    return `${(n / 1024 / 1024).toFixed(1)} MB`;
  }

  $: doneCount = items.filter((i) => i.status === 'done').length;
  $: failedCount = items.filter((i) => i.status === 'failed').length;
</script>

<section class="space-y-6">
  <header>
    <h1 class="text-2xl font-semibold tracking-tight">Upload documents</h1>
    <p class="mt-1 text-sm text-neutral-600">
      Drag receipts or invoices here, or pick from your computer. JPG, PNG, PDF · max 10 MB each.
    </p>
  </header>

  <div
    role="button"
    tabindex="0"
    class="rounded-lg border-2 border-dashed p-10 text-center transition-colors"
    class:border-brand-500={dragging}
    class:bg-brand-50={dragging}
    class:border-neutral-300={!dragging}
    on:dragover|preventDefault={() => (dragging = true)}
    on:dragleave={() => (dragging = false)}
    on:drop={onDrop}
    on:click={() => inputEl.click()}
    on:keydown={(e) => (e.key === 'Enter' || e.key === ' ') && inputEl.click()}
  >
    <p class="text-sm text-neutral-700">
      Drop files here, or <span class="font-medium text-brand-700">browse</span>
    </p>
    <input
      bind:this={inputEl}
      type="file"
      multiple
      accept={ACCEPT}
      class="hidden"
      on:change={onPick}
    />
  </div>

  {#if items.length > 0}
    <div class="flex items-center justify-between text-sm text-neutral-600">
      <span>{doneCount} of {items.length} done{failedCount ? ` · ${failedCount} failed` : ''}</span>
      {#if doneCount > 0}
        <a class="text-brand-700 hover:underline" href="/documents">View documents →</a>
      {/if}
    </div>

    <ul class="divide-y divide-neutral-200 rounded-lg border border-neutral-200 bg-white">
      {#each items as item (item.id)}
        <li class="flex items-center gap-3 p-3">
          <div class="flex h-10 w-10 items-center justify-center rounded bg-neutral-100 text-xs text-neutral-500">
            {item.file.type === 'application/pdf' ? 'PDF' : 'IMG'}
          </div>
          <div class="min-w-0 flex-1">
            <div class="flex items-center gap-2 text-sm">
              <span class="truncate font-medium">{item.file.name}</span>
              <span class="text-neutral-500">{humanSize(item.file.size)}</span>
            </div>
            <div class="mt-1 h-1.5 w-full overflow-hidden rounded bg-neutral-100">
              <div
                class="h-full transition-all"
                class:bg-brand-500={item.status !== 'failed'}
                class:bg-red-500={item.status === 'failed'}
                style="width: {Math.round(item.progress * 100)}%"
              ></div>
            </div>
            {#if item.error}
              <p class="mt-1 text-xs text-red-600">Error: {item.error}</p>
            {/if}
          </div>
          <div class="flex items-center gap-2">
            <span
              class="pill"
              class:bg-neutral-100={item.status === 'queued'}
              class:bg-brand-100={item.status === 'uploading' || item.status === 'processing'}
              class:bg-green-100={item.status === 'done'}
              class:bg-red-100={item.status === 'failed'}
              class:text-green-800={item.status === 'done'}
              class:text-red-800={item.status === 'failed'}
            >
              {item.status}
            </span>
            {#if item.status === 'done' && item.documentId}
              <a class="btn-secondary text-xs" href="/review/{item.documentId}">Review</a>
            {:else if item.status === 'failed'}
              <button class="btn-secondary text-xs" on:click={() => retry(item.id)}>Retry</button>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</section>
