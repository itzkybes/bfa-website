<script>
  import { page } from '$app/stores';
  export let status = 500;
  export let error = null;

  $: isNotFound = Number(status) === 404;
  $: title = isNotFound ? 'Page not found' : 'We hit a snag';
  $: message = isNotFound
    ? 'The page you are looking for may have moved or no longer exists.'
    : 'The page could not be loaded. Your league data has not been changed.';
</script>

<svelte:head>
  <title>{status || 500} · BFA</title>
  <meta name="robots" content="noindex" />
</svelte:head>

<div class="page wrap error-page">
  <section class="error-panel" role="alert" aria-live="assertive">
    <div class="eyebrow">BFA · System notice</div>
    <div class="error-code">{status || 500}</div>
    <h1 class="page-title">{title}</h1>
    <p class="page-sub">{message}</p>
    <div class="error-actions">
      <a class="btn primary" href={$page.url.href}>Try again</a>
      <a class="btn" href="/">Return home</a>
    </div>
  </section>
</div>

<style>
  .error-page { display: grid; min-height: 52vh; place-items: center; }
  .error-panel {
    width: min(100%, 620px);
    padding: clamp(1.5rem, 4vw, 2.5rem);
    border: 1px solid var(--border-subtle);
    border-left: 4px solid var(--accent);
    border-radius: 8px;
    background: var(--surface-1);
    box-shadow: var(--card-shadow);
    text-align: center;
  }
  .error-code { margin: 1rem 0 .2rem; color: var(--accent); font-family: var(--font-display); font-size: clamp(3rem, 12vw, 5rem); line-height: .95; }
  .error-panel .page-title { margin: .3rem 0 .7rem; font-size: clamp(2rem, 6vw, 3rem); }
  .error-panel .page-sub { max-width: 48ch; margin: 0 auto; }
  .error-actions { display: flex; justify-content: center; flex-wrap: wrap; gap: .65rem; margin-top: 1.5rem; }
</style>