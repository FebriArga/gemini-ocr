<script lang="ts">
  import { enhance } from '$app/forms';
  import type { ActionData } from './$types';

  export let form: ActionData;

  $: errorMessage =
    form?.error === 'invalid_credentials'
      ? 'Invalid email or password.'
      : form?.error === 'missing_fields'
        ? 'Email and password are required.'
        : form?.error === 'rate_limited'
          ? 'Too many attempts. Try again in a minute.'
          : null;
</script>

<section class="mx-auto max-w-sm py-12">
  <h1 class="text-2xl font-semibold tracking-tight">Log in</h1>
  <p class="mt-2 text-sm text-neutral-600">Enter your credentials to continue.</p>

  <form method="POST" use:enhance class="mt-6 space-y-4">
    <div>
      <label for="email" class="block text-sm font-medium text-neutral-700">Email</label>
      <input
        id="email"
        name="email"
        type="email"
        autocomplete="email"
        required
        value={form?.email ?? ''}
        class="input mt-1"
      />
    </div>
    <div>
      <label for="password" class="block text-sm font-medium text-neutral-700">Password</label>
      <input
        id="password"
        name="password"
        type="password"
        autocomplete="current-password"
        required
        class="input mt-1"
      />
    </div>

    {#if errorMessage}
      <p class="text-sm text-red-600" role="alert">{errorMessage}</p>
    {/if}

    <button type="submit" class="btn-primary w-full">Log in</button>
  </form>
</section>
