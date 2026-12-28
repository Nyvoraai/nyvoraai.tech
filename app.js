/* ==========================================================================
   NyvoraAI — Shared Multi-Page Editorial Interactions
   ========================================================================== */

(() => {
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // 1. Scroll progress bar + header shadow + giant watermark parallax
  const scrollBar = document.getElementById('scroll-progress');
  const header = document.getElementById('site-header');
  const watermark = document.querySelector('.hero-watermark');

  const onScroll = () => {
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const progress = docHeight > 0 ? Math.min(1, Math.max(0, scrollTop / docHeight)) : 0;

    if (scrollBar) {
      scrollBar.style.width = `${(progress * 100).toFixed(2)}%`;
    }
    if (header) {
      header.classList.toggle('scrolled', scrollTop > 20);
    }
    if (watermark && !prefersReducedMotion && scrollTop < 900) {
      watermark.style.transform = `translate3d(${(-scrollTop * 0.08).toFixed(1)}px, 0, 0)`;
    }
  };

  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // 2. Smooth custom cursor dot (desktop fine pointers only)
  const cursor = document.getElementById('cursor-dot');
  if (cursor && !prefersReducedMotion && window.matchMedia('(pointer: fine)').matches) {
    let targetX = -100;
    let targetY = -100;
    let curX = -100;
    let curY = -100;

    document.addEventListener('pointermove', (e) => {
      targetX = e.clientX;
      targetY = e.clientY;
      cursor.classList.add('is-active');
    });

    document.addEventListener('pointerleave', () => {
      cursor.classList.remove('is-active');
    });

    const interactiveSelector = 'a, button, .paper-pill, .cta-pill, .method-card, .insight-card, .index-row, .value-card';
    document.querySelectorAll(interactiveSelector).forEach((el) => {
      el.addEventListener('pointerenter', () => cursor.classList.add('is-hovering'));
      el.addEventListener('pointerleave', () => cursor.classList.remove('is-hovering'));
    });

    const tickCursor = () => {
      curX += (targetX - curX) * 0.22;
      curY += (targetY - curY) * 0.22;
      cursor.style.left = `${curX.toFixed(1)}px`;
      cursor.style.top = `${curY.toFixed(1)}px`;
      requestAnimationFrame(tickCursor);
    };
    requestAnimationFrame(tickCursor);
  }

  // 3. Mobile navigation drawer
  const navToggle = document.getElementById('nav-toggle');
  const drawer = document.getElementById('mobile-drawer');
  const drawerClose = document.getElementById('drawer-close');

  const setDrawer = (open) => {
    if (!drawer || !navToggle) return;
    drawer.classList.toggle('open', open);
    drawer.setAttribute('aria-hidden', String(!open));
    navToggle.setAttribute('aria-expanded', String(open));
    document.body.classList.toggle('drawer-open', open);
  };

  if (navToggle) navToggle.addEventListener('click', () => setDrawer(true));
  if (drawerClose) drawerClose.addEventListener('click', () => setDrawer(false));
  if (drawer) {
    drawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => setDrawer(false));
    });
  }

  // 4. IntersectionObserver for scroll reveals + stat count-up
  const revealEls = document.querySelectorAll('.reveal');
  const countEls = document.querySelectorAll('[data-count]');

  const animateCount = (el) => {
    if (el.dataset.counted === 'true') return;
    el.dataset.counted = 'true';

    const target = Number(el.dataset.count);
    const suffix = el.dataset.suffix || '';
    if (Number.isNaN(target) || prefersReducedMotion) {
      el.textContent = `${target}${suffix}`;
      return;
    }

    const duration = 1100;
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = `${Math.round(target * eased)}${suffix}`;
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  if ('IntersectionObserver' in window) {
    const revealObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            revealObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -25px 0px' }
    );
    revealEls.forEach((el) => revealObs.observe(el));

    const countObs = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            countObs.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.3 }
    );
    countEls.forEach((el) => countObs.observe(el));

    const footerEl = document.querySelector('.akool-footer');
    if (footerEl && !prefersReducedMotion) {
      footerEl.classList.add('animate-ready');
      const footerObs = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              footerEl.classList.add('is-visible');
              footerObs.unobserve(footerEl);
            }
          });
        },
        { threshold: 0.08 }
      );
      footerObs.observe(footerEl);
    }
  } else {
    revealEls.forEach((el) => el.classList.add('is-visible'));
    countEls.forEach(animateCount);
  }

  // 5. Horizontal carousel controls
  const track = document.getElementById('guides-track');
  const prevBtn = document.getElementById('carousel-prev');
  const nextBtn = document.getElementById('carousel-next');

  if (track && prevBtn && nextBtn) {
    const scrollStep = () => Math.min(400, track.clientWidth * 0.85);
    prevBtn.addEventListener('click', () => {
      track.scrollBy({ left: -scrollStep(), behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
    nextBtn.addEventListener('click', () => {
      track.scrollBy({ left: scrollStep(), behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  }

  // 6. Combined Category Filter + Live Search (Home, Blog, AI News)
  const filterBtns = document.querySelectorAll('.filter-btn');
  const cards = document.querySelectorAll('.filterable-card');
  const searchInput = document.getElementById('article-search');
  const countDisplay = document.getElementById('article-count');

  let activeFilter = 'all';
  let searchQuery = '';

  const applyFilters = () => {
    if (!cards.length) return;
    let visibleCount = 0;

    cards.forEach((card) => {
      const cat = card.dataset.category || '';
      const text = card.textContent.toLowerCase();
      const matchCat = activeFilter === 'all' || cat === activeFilter;
      const matchSearch = !searchQuery || text.includes(searchQuery);
      const show = matchCat && matchSearch;
      card.classList.toggle('is-hidden', !show);
      if (show) visibleCount++;
    });

    if (countDisplay) {
      countDisplay.textContent = `${visibleCount} article${visibleCount === 1 ? '' : 's'}`;
    }
  };

  filterBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter || 'all';
      filterBtns.forEach((b) => {
        b.classList.toggle('is-active', b === btn);
        b.setAttribute('aria-pressed', String(b === btn));
      });
      applyFilters();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value.trim().toLowerCase();
      applyFilters();
    });
  }

  // 7. FAQ Accordion
  const faqItems = document.querySelectorAll('.faq-item');
  faqItems.forEach((item) => {
    const trigger = item.querySelector('.faq-trigger');
    if (!trigger) return;
    trigger.addEventListener('click', () => {
      const isOpen = item.classList.contains('is-open');
      faqItems.forEach((other) => {
        other.classList.remove('is-open');
        const otherBtn = other.querySelector('.faq-trigger');
        if (otherBtn) otherBtn.setAttribute('aria-expanded', 'false');
      });
      if (!isOpen) {
        item.classList.add('is-open');
        trigger.setAttribute('aria-expanded', 'true');
      }
    });
  });

  // 8. Interactive bottom floating pills gentle click bounce
  document.querySelectorAll('.cta-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      pill.style.transform = 'translateY(-14px) rotate(0deg) scale(1.08)';
      window.setTimeout(() => {
        pill.style.transform = '';
      }, 260);
    });
  });

  // 9. Newsletter form handler
  const nlForm = document.getElementById('newsletter-form');
  const nlEmail = document.getElementById('nl-email');
  const nlFeedback = document.getElementById('nl-feedback');

  if (nlForm && nlEmail && nlFeedback) {
    nlForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const value = nlEmail.value.trim();
      const valid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
      if (!valid) {
        nlFeedback.textContent = 'Please enter a valid email address.';
        nlFeedback.classList.add('is-error');
        nlEmail.focus();
        return;
      }
      nlFeedback.classList.remove('is-error');
      nlFeedback.textContent = `Subscribed! Weekly AI briefings will be sent to ${value}.`;
      nlForm.reset();
    });
  }

  // 10. Contact page form handler (Formspree-backed)
  const contactForm = document.getElementById('contact-form');
  const contactStatus = document.getElementById('contact-status');
  if (contactForm && contactStatus) {
    contactForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = (document.getElementById('c-name')?.value || '').trim();
      const email = (document.getElementById('c-email')?.value || '').trim();
      const topic = document.getElementById('c-topic')?.value || '';
      const message = (document.getElementById('c-message')?.value || '').trim();

      if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !topic || !message) {
        contactStatus.textContent = 'Please complete all required fields with a valid email.';
        contactStatus.style.color = '#dc2626';
        return;
      }

      const submitBtn = contactForm.querySelector('button[type="submit"]');
      if (submitBtn) submitBtn.disabled = true;
      contactStatus.style.color = '#525d73';
      contactStatus.textContent = 'Sending message...';

      try {
        const res = await fetch(contactForm.action, {
          method: 'POST',
          headers: { Accept: 'application/json' },
          body: new FormData(contactForm),
        });
        if (res.ok) {
          contactStatus.style.color = '#059669';
          contactStatus.textContent = `Thank you, ${name}! Your "${topic}" message has been sent — we reply within 1–2 business days.`;
          contactForm.reset();
        } else {
          throw new Error('Submission failed');
        }
      } catch {
        contactStatus.style.color = '#dc2626';
        contactStatus.textContent = 'Could not send via form right now — please email partnership@nyvoraai.tech directly.';
      } finally {
        if (submitBtn) submitBtn.disabled = false;
      }
    });
  }
})();
