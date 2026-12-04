<script lang="ts">
  // ============================================================================
  // INDICADOR VISUAL DE VENTOSA (SOPAPA) EN DISPOSITIVOS CON PUNTERO
  // Envuelve el tablero y proyecta un aro luminoso del color del Reset activo
  // siguiendo el puntero del ratón sin interferir en los clics ni gestos táctiles.
  // ============================================================================
  import type { Snippet } from 'svelte';

  interface Props {
    colorHex: string;
    active: boolean;
    children: Snippet;
  }

  let { colorHex, active, children }: Props = $props();

  let x = $state(0);
  let y = $state(0);
  let visible = $state(false);
  let isPressed = $state(false);

  function handlePointerMove(event: PointerEvent) {
    if (event.pointerType !== 'mouse') {
      visible = false;
      return;
    }
    const rect = (event.currentTarget as HTMLElement).getBoundingClientRect();
    x = event.clientX - rect.left;
    y = event.clientY - rect.top;
    visible = true;
  }

  function handlePointerLeave() {
    visible = false;
    isPressed = false;
  }
</script>

<div
  role="presentation"
  class="relative h-full w-full"
  onpointermove={handlePointerMove}
  onpointerleave={handlePointerLeave}
  onpointerdown={() => (isPressed = true)}
  onpointerup={() => (isPressed = false)}
>
  {@render children()}

  {#if active && visible}
    <div
      class="pointer-events-none absolute z-30 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 transition-transform duration-75"
      style="left: {x}px; top: {y}px; width: {isPressed ? '26px' : '34px'}; height: {isPressed
        ? '26px'
        : '34px'}; border-color: {colorHex}; box-shadow: 0 0 14px {colorHex}; opacity: {isPressed
        ? 0.9
        : 0.55};"
    ></div>
  {/if}
</div>
