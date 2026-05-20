<script lang="ts">
  import { page } from '$app/stores';

  export let user: { email: string } | null = null;

  $: pathname = $page.url.pathname;
  $: isActive = (href: string) => pathname === href || pathname.startsWith(href + '/');
</script>

<header class="border-b border-neutral-200 bg-white">
  <div class="mx-auto flex h-14 max-w-6xl items-center justify-between px-4">
    <a href="/" class="flex items-center gap-2 text-sm font-semibold tracking-tight">
      <span class="inline-block h-6 w-6 rounded bg-brand-600"></span>
      Smart Doc Reader
    </a>

    {#if user}
      <nav class="flex items-center gap-1 text-sm">
        <a
          href="/upload"
          class="rounded-md px-3 py-1.5 hover:bg-neutral-100"
          class:bg-neutral-100={isActive('/upload')}
          class:font-medium={isActive('/upload')}
        >
          Upload
        </a>
        <a
          href="/documents"
          class="rounded-md px-3 py-1.5 hover:bg-neutral-100"
          class:bg-neutral-100={isActive('/documents')}
          class:font-medium={isActive('/documents')}
        >
          Documents
        </a>
      </nav>

      <form method="POST" action="/api/auth/logout" class="flex items-center gap-3">
        <span class="hidden text-xs text-neutral-500 sm:inline">{user.email}</span>
        <button type="submit" class="btn-secondary">Log out</button>
      </form>
    {:else}
      <a href="/login" class="btn-secondary">Log in</a>
    {/if}
  </div>
</header>
