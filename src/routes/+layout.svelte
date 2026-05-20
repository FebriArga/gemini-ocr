<script lang="ts">
  import '../app.css';
  import Header from '$lib/components/Header.svelte';

  export let data: { user: { id: string; email: string } | null };
</script>

<div class="flex min-h-screen flex-col">
  <Header user={data.user} />
  <main class="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
    <slot />
  </main>
  <footer class="border-t border-neutral-200 bg-white py-4 text-center text-xs text-neutral-500">
    Smart Document Reader · running on Cloudflare Workers
  </footer>
</div>
