import {
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  afterNextRender,
  effect,
  inject,
  input,
} from '@angular/core';

/**
 * Shrinks the text inside the host element until it fits the host box.
 *
 * The host must have a size that does not depend on its content (fixed / flex /
 * grid sized, overflow hidden). The directive only writes the unitless CSS custom
 * property `--fit` (1 → `fitMin`) on the host; the stylesheet decides how to use
 * it, typically `font-size: calc(<base> * var(--fit, 1))`.
 *
 * The measured content is the host's first element child (or the host itself).
 * Fitting re-runs when the bound value changes, when the host box is resized and
 * when the class of the closest `[data-fit-root]` ancestor changes (display modes).
 */
@Directive({
  selector: '[appFitText]',
  standalone: true,
})
export class FitTextDirective {
  /** Value the content is rendered from; a change triggers a new fit. */
  readonly appFitText = input<unknown>(undefined);

  /** Smallest allowed scale factor. */
  readonly fitMin = input(0.5);

  /** Scale decrement per attempt. */
  readonly fitStep = input(0.05);

  private readonly host: HTMLElement = inject(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private resizeObserver: ResizeObserver | null = null;
  private mutationObserver: MutationObserver | null = null;
  private lastBox = '';

  constructor() {
    effect(() => {
      this.appFitText();
      this.fitMin();
      this.fitStep();
      afterNextRender(() => this.fit(), { injector: this.injector });
    });

    afterNextRender(() => {
      if (typeof ResizeObserver !== 'undefined') {
        this.resizeObserver = new ResizeObserver(() => {
          const box = `${this.host.clientWidth}x${this.host.clientHeight}`;
          if (box !== this.lastBox) {
            this.fit();
          }
        });
        this.resizeObserver.observe(this.host);
      }

      const root = this.host.closest('[data-fit-root]');
      if (root && typeof MutationObserver !== 'undefined') {
        this.mutationObserver = new MutationObserver(() => this.fit());
        this.mutationObserver.observe(root, { attributes: true, attributeFilter: ['class'] });
      }
    });

    inject(DestroyRef).onDestroy(() => {
      this.resizeObserver?.disconnect();
      this.mutationObserver?.disconnect();
    });
  }

  /** Finds the largest scale (in steps) at which the content fits the host. */
  private fit(): void {
    const host = this.host;
    if (!host.isConnected) {
      return;
    }

    // A display mode may enlarge the base size through --text-scale; the floor stays
    // tied to the unscaled size so enlarged text never truncates earlier than normal text.
    const textScale = parseFloat(getComputedStyle(host).getPropertyValue('--text-scale')) || 1;
    const min = Math.min(1, Math.max(0.1, this.fitMin() / Math.max(1, textScale)));
    const step = Math.max(0.01, this.fitStep());
    let scale = 1;
    host.style.setProperty('--fit', '1');

    while (scale > min && this.overflows()) {
      scale = Math.max(min, Math.round((scale - step) * 1000) / 1000);
      host.style.setProperty('--fit', String(scale));
    }

    // Layout metrics are whole pixels: keep a small margin so a sub-pixel overflow
    // cannot still trigger an ellipsis at the scale that measured as fitting.
    if (scale < 1 && scale > min) {
      host.style.setProperty('--fit', String(Math.max(min, Math.round((scale - 0.02) * 1000) / 1000)));
    }

    this.lastBox = `${host.clientWidth}x${host.clientHeight}`;
  }

  private overflows(): boolean {
    const host = this.host;
    const content = (host.firstElementChild as HTMLElement | null) ?? host;
    const tolerance = 0;

    return (
      content.scrollWidth > content.clientWidth + tolerance ||
      content.scrollHeight > content.clientHeight + tolerance ||
      content.offsetWidth > host.clientWidth + tolerance ||
      content.offsetHeight > host.clientHeight + tolerance ||
      host.scrollWidth > host.clientWidth + tolerance ||
      host.scrollHeight > host.clientHeight + tolerance
    );
  }
}
