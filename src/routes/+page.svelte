<script lang="ts">
  export let data: { user: { id: string; email: string } | null };
</script>

<section class="mx-auto max-w-2xl py-12 text-center">
  <h1 class="text-3xl font-semibold tracking-tight">Smart Document Reader</h1>
  <p class="mt-3 text-neutral-600">
    Upload receipts and invoices, extract structured data with AI, review and export.
  </p>
  <div class="mt-6 flex justify-center gap-3">
    {#if data.user}
      <a href="/upload" class="btn-primary">Upload a document</a>
      <a href="/documents" class="btn-secondary">View documents</a>
    {:else}
      <a href="/login" class="btn-primary">Log in</a>
    {/if}
  </div>
</section>
