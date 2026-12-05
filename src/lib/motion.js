import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flip } from 'gsap/Flip';

gsap.registerPlugin(ScrollTrigger, Flip);

let activeMatchMedia = null;
let activeHeaderEl = null;
let activeHeaderTrigger = null;
let activeHeaderScrollListener = null;

/**
 * Return whether the user currently prefers reduced motion.
 */
export function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function escapeSelectorValue(value) {
  return typeof CSS !== 'undefined' && typeof CSS.escape === 'function'
    ? CSS.escape(value)
    : String(value).replace(/["\\]/g, '\\$&');
}

function createHeaderTrigger(headerEl) {
  if (!headerEl) return null;
  const sync = () => {
    headerEl.classList.toggle('is-scrolled', window.scrollY > 24);
  };
  sync();
  return ScrollTrigger.create({
    id: 'header-scroll-state',
    start: 24,
    end: 'max',
    onEnter: () => headerEl.classList.add('is-scrolled'),
    onLeaveBack: () => headerEl.classList.remove('is-scrolled'),
    onRefresh: sync,
  });
}

function ensureHeaderScrollState() {
  if (!activeHeaderEl || typeof window === 'undefined') return;
  if (prefersReducedMotion()) {
    if (activeHeaderTrigger) {
      activeHeaderTrigger.kill();
      activeHeaderTrigger = null;
    }
    if (!activeHeaderScrollListener) {
      const onScroll = () => {
        activeHeaderEl?.classList.toggle('is-scrolled', window.scrollY > 24);
      };
      onScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
      activeHeaderScrollListener = onScroll;
    }
    return;
  }

  if (activeHeaderScrollListener) {
    window.removeEventListener('scroll', activeHeaderScrollListener);
    activeHeaderScrollListener = null;
  }

  if (!activeHeaderTrigger || !ScrollTrigger.getById('header-scroll-state')) {
    activeHeaderTrigger = createHeaderTrigger(activeHeaderEl);
  }
}

/**
 * Capture GSAP Flip state for a product card before navigating to its PDP.
 */
export function captureProductFlip(slug) {
  if (!slug || prefersReducedMotion() || typeof document === 'undefined') return null;
  const flipId = `product-${slug}`;
  const el = document.querySelector(`[data-flip-id="${escapeSelectorValue(flipId)}"]`);
  if (!el) return null;
  const rect = el.getBoundingClientRect();
  if (!rect.width && !rect.height) return null;
  try {
    return Flip.getState(el);
  } catch {
    return null;
  }
}

/**
 * Revert active matchMedia context and kill all ScrollTrigger instances before SPA DOM swaps.
 */
export function cleanupRouteMotion() {
  if (activeMatchMedia) {
    activeMatchMedia.revert();
    activeMatchMedia = null;
  }
  activeHeaderTrigger = null;
  ScrollTrigger.getAll().forEach((t) => t.kill());
}

/**
 * Initialize responsive, reduced-motion-safe GSAP choreography for the active route.
 */
export function initRouteMotion({ path = '/', flipState = null, flipId = null } = {}) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  if (activeMatchMedia) {
    cleanupRouteMotion();
  }

  activeMatchMedia = gsap.matchMedia();

  activeMatchMedia.add(
    {
      isDesktop: '(min-width: 900px)',
      isMobile: '(max-width: 899px)',
      reduceMotion: '(prefers-reduced-motion: reduce)',
    },
    (context) => {
      const { isDesktop, reduceMotion } = context.conditions;

      if (reduceMotion) {
        const reducedTargets = gsap.utils.toArray(
          '#main, [data-reveal], .hero-stage-frame, .hero-stage-img, .hero-title-line, .hero-secondary-card, .hero-cta-row, .hero-rail, .hero-inset, .hero-campaign-media'
        );
        if (reducedTargets.length) {
          gsap.set(reducedTargets, { clearProps: 'all', autoAlpha: 1 });
        }
        ensureHeaderScrollState();
        return;
      }

      const cleanups = [];

      // 1. Shared-element Flip transition from product card -> PDP
      let didFlip = false;
      if (flipState && flipId) {
        const flipTarget = document.querySelector(`[data-flip-id="${escapeSelectorValue(flipId)}"]`);
        if (flipTarget) {
          try {
            Flip.from(flipState, {
              duration: 0.65,
              ease: 'expo.inOut',
              absolute: true,
              nested: true,
              zIndex: 40,
            });
            didFlip = true;
          } catch {
            didFlip = false;
          }
        }
      }

      if (flipId && !didFlip) {
        const mainEl = document.querySelector('#main');
        if (mainEl) {
          gsap.fromTo(
            mainEl,
            { autoAlpha: 0.01 },
            {
              autoAlpha: 1,
              duration: 0.3,
              ease: 'power2.out',
              clearProps: 'opacity,visibility',
            }
          );
        }
      }

      // 2. Hero entrance choreography (home route only)
      const isHome = !path || path === '/' || path === '/index.html';
      const heroEl = isHome ? document.querySelector('.hero') : null;
      if (heroEl) {
        const stageFrame = gsap.utils.toArray('.hero-stage-frame', heroEl);
        const stageImg = gsap.utils.toArray('.hero-stage-img', heroEl);
        const titleLines = gsap.utils.toArray('.hero-title-line', heroEl);
        const heroMeta = gsap.utils.toArray('.hero-secondary-card, .hero-cta-row, .hero-rail', heroEl);

        const heroTl = gsap.timeline({ defaults: { ease: 'expo.out' } });

        if (stageFrame.length) {
          heroTl.fromTo(
            stageFrame,
            { clipPath: 'inset(0% 0% 100% 0%)' },
            {
              clipPath: 'inset(0% 0% 0% 0%)',
              duration: 0.9,
              ease: 'expo.out',
              clearProps: 'clipPath',
            },
            0
          );
        }

        if (stageImg.length) {
          heroTl.fromTo(
            stageImg,
            { scale: 1.1 },
            {
              scale: 1,
              duration: 1.05,
              ease: 'expo.out',
            },
            0
          );
        }

        if (titleLines.length) {
          heroTl.fromTo(
            titleLines,
            { yPercent: 110, autoAlpha: 1 },
            {
              yPercent: 0,
              duration: 0.85,
              stagger: 0.08,
              ease: 'expo.out',
              clearProps: 'transform,opacity,visibility',
            },
            stageFrame.length || stageImg.length ? '-=0.65' : 0
          );
        }

        if (heroMeta.length) {
          heroTl.fromTo(
            heroMeta,
            { autoAlpha: 0, y: 16 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.6,
              stagger: 0.06,
              ease: 'power3.out',
              clearProps: 'transform,opacity,visibility',
            },
            '-=0.45'
          );
        }
      }

      // 3. Batched GPU reveal for editorial cards and sections
      const revealEls = gsap.utils.toArray('[data-reveal]');
      if (revealEls.length) {
        gsap.set(revealEls, { autoAlpha: 0, y: 22 });
        ScrollTrigger.batch(revealEls, {
          start: 'top 88%',
          once: true,
          onEnter: (batch) => {
            gsap.to(batch, {
              autoAlpha: 1,
              y: 0,
              duration: 0.55,
              stagger: 0.06,
              ease: 'power2.out',
              overwrite: 'auto',
              clearProps: 'transform,opacity,visibility',
            });
          },
        });
      }

      // 4. Desktop-only scrubbed hero depth, parallax, and community lookbook drift
      if (isDesktop) {
        if (heroEl) {
          const heroStageImg = heroEl.querySelector('.hero-stage-img');
          if (heroStageImg) {
            gsap.fromTo(
              heroStageImg,
              { yPercent: 0 },
              {
                yPercent: 8,
                ease: 'none',
                scrollTrigger: {
                  trigger: heroEl,
                  start: 'top top',
                  end: 'bottom top',
                  scrub: 0.6,
                },
              }
            );
          }

          const heroEditorial = heroEl.querySelector('.hero-editorial');
          if (heroEditorial) {
            gsap.fromTo(
              heroEditorial,
              { yPercent: 0 },
              {
                yPercent: -4,
                ease: 'none',
                scrollTrigger: {
                  trigger: heroEl,
                  start: 'top top',
                  end: 'bottom top',
                  scrub: 0.6,
                },
              }
            );
          }
        }

        const parallaxEls = gsap.utils.toArray('[data-parallax]');
        for (const el of parallaxEls) {
          if (el.matches('.hero-stage-img, .hero-editorial')) continue;
          const amount = Number(el.dataset.parallax) || 8;
          const triggerEl = el.parentElement || el;
          gsap.fromTo(
            el,
            { yPercent: -amount * 0.5 },
            {
              yPercent: amount * 0.5,
              ease: 'none',
              scrollTrigger: {
                trigger: triggerEl,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.6,
              },
            }
          );
        }

        const communityTracks = gsap.utils.toArray('.community-track');
        for (const track of communityTracks) {
          const triggerEl = track.closest('.community') || track.parentElement || track;
          gsap.fromTo(
            track,
            { xPercent: 0 },
            {
              xPercent: -6,
              ease: 'none',
              scrollTrigger: {
                trigger: triggerEl,
                start: 'top bottom',
                end: 'bottom top',
                scrub: 0.8,
              },
            }
          );
        }
      }

      // 5. Continuous material ticker loop (pauses on hover/focus-within)
      const tickerTracks = gsap.utils.toArray('.ticker-track');
      for (const track of tickerTracks) {
        const tween = gsap.to(track, {
          xPercent: -50,
          duration: 28,
          repeat: -1,
          ease: 'none',
        });
        const host = track.closest('.ticker') || track;
        const pause = () => tween.pause();
        const resume = () => {
          if (!host.matches(':hover') && !host.matches(':focus-within')) {
            tween.play();
          }
        };
        host.addEventListener('mouseenter', pause);
        host.addEventListener('mouseleave', resume);
        host.addEventListener('focusin', pause);
        host.addEventListener('focusout', resume);
        cleanups.push(() => {
          host.removeEventListener('mouseenter', pause);
          host.removeEventListener('mouseleave', resume);
          host.removeEventListener('focusin', pause);
          host.removeEventListener('focusout', resume);
          tween.kill();
        });
      }

      ensureHeaderScrollState();

      const rafId = requestAnimationFrame(() => {
        ScrollTrigger.refresh();
      });
      cleanups.push(() => cancelAnimationFrame(rafId));

      return () => {
        cleanups.forEach((fn) => fn());
      };
    }
  );
}

/**
 * Animate a native <dialog> when opened via showModal().
 */
export function animateDialogOpen(dialogEl, variant = 'palette') {
  if (!dialogEl) return;

  gsap.killTweensOf(dialogEl);

  if (prefersReducedMotion()) {
    gsap.set(dialogEl, { clearProps: 'transform,opacity,visibility' });
    return;
  }

  const resetOnClose = () => {
    gsap.killTweensOf(dialogEl);
    gsap.set(dialogEl, { clearProps: 'transform,opacity,visibility' });
  };
  dialogEl.addEventListener('close', resetOnClose, { once: true });

  if (variant === 'drawer') {
    gsap.fromTo(
      dialogEl,
      { xPercent: 100 },
      {
        xPercent: 0,
        duration: 0.38,
        ease: 'power3.out',
        clearProps: 'transform',
      }
    );
    return;
  }

  gsap.fromTo(
    dialogEl,
    { y: -14, autoAlpha: 0 },
    {
      y: 0,
      autoAlpha: 1,
      duration: 0.28,
      ease: 'power2.out',
      clearProps: 'transform,opacity,visibility',
    }
  );
}

/**
 * Toggle `.is-scrolled` on the site header after 24px of vertical scroll.
 * Returns a cleanup function.
 */
export function initHeaderScrollState(headerEl) {
  if (!headerEl || typeof window === 'undefined') return () => {};

  if (activeHeaderTrigger) {
    activeHeaderTrigger.kill();
    activeHeaderTrigger = null;
  }
  if (activeHeaderScrollListener) {
    window.removeEventListener('scroll', activeHeaderScrollListener);
    activeHeaderScrollListener = null;
  }

  activeHeaderEl = headerEl;
  ensureHeaderScrollState();

  return () => {
    if (activeHeaderTrigger) {
      activeHeaderTrigger.kill();
      activeHeaderTrigger = null;
    }
    if (activeHeaderScrollListener) {
      window.removeEventListener('scroll', activeHeaderScrollListener);
      activeHeaderScrollListener = null;
    }
    activeHeaderEl = null;
  };
}

/**
 * Animate interactive hero look swaps on `[data-hero-swap]` inside `stageEl`.
 */
export function animateHeroLookSwap(stageEl) {
  if (!stageEl || typeof document === 'undefined') return;

  const targets = gsap.utils.toArray('[data-hero-swap]', stageEl);
  if (stageEl.matches?.('[data-hero-swap]')) {
    targets.unshift(stageEl);
  }
  if (!targets.length) return;

  if (prefersReducedMotion()) {
    gsap.set(targets, { clearProps: 'opacity,visibility,scale', autoAlpha: 1 });
    return;
  }

  gsap.fromTo(
    targets,
    { autoAlpha: 0.45, scale: 1.035 },
    {
      autoAlpha: 1,
      scale: 1,
      duration: 0.42,
      ease: 'power2.out',
      overwrite: 'auto',
      clearProps: 'opacity,visibility',
    }
  );
}
