/* ==========================================================================
   google-reviews-carousel.js
   A self-contained, dependency-free Google Reviews carousel widget.
   Drop in one <script> tag. Configure via window.ReviewsConfig.
   ========================================================================== */

(function () {
  'use strict';

  /* --------------------------------------------------------------------------
     1. CONFIGURATION — merge caller's ReviewsConfig with sensible defaults
     -------------------------------------------------------------------------- */

  var cfg = window.ReviewsConfig || {};

  var config = {
    proxyUrl:        cfg.proxyUrl        || '',
    accentColor:     cfg.accentColor     || '#4285F4',
    bgColor:         cfg.bgColor         || '#ffffff',
    autoplayMs:      cfg.autoplayMs      !== undefined ? cfg.autoplayMs : 5000,
    minRating:       cfg.minRating       !== undefined ? cfg.minRating  : 4,
    maxReviews:      cfg.maxReviews      || 5,
    targetId:        cfg.targetId        || 'reviews-grid',
    fallbackReviews: cfg.fallbackReviews || []
  };

  /* --------------------------------------------------------------------------
     2. CSS — injected into <head> once, all classes prefixed with .sy-
     -------------------------------------------------------------------------- */

  function injectStyles() {
    if (document.getElementById('sy-reviews-styles')) return;

    var style = document.createElement('style');
    style.id = 'sy-reviews-styles';
    style.textContent = [

      /* Root carousel container */
      '.sy-carousel {',
      '  position: relative;',
      '  width: 100%;',
      '  overflow: hidden;',
      '  box-sizing: border-box;',
      '  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;',
      '}',

      /* The sliding track that holds all cards side by side */
      '.sy-track {',
      '  display: flex;',
      '  transition: transform 0.4s ease;',
      '  will-change: transform;',
      '}',

      /* Individual review card */
      '.sy-card {',
      '  min-width: 100%;',
      '  box-sizing: border-box;',
      '  padding: 32px 28px;',
      '  background: ' + config.bgColor + ';',
      '  border-radius: 12px;',
      '  box-shadow: 0 2px 12px rgba(0,0,0,0.08);',
      '  display: flex;',
      '  flex-direction: column;',
      '  gap: 16px;',
      '}',

      /* Author row: avatar + name */
      '.sy-author {',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 14px;',
      '}',

      /* Round avatar circle showing the author initial */
      '.sy-avatar {',
      '  width: 48px;',
      '  height: 48px;',
      '  border-radius: 50%;',
      '  background: ' + config.accentColor + ';',
      '  color: #fff;',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  font-size: 20px;',
      '  font-weight: 700;',
      '  flex-shrink: 0;',
      '  text-transform: uppercase;',
      '}',

      /* Author name text */
      '.sy-name {',
      '  font-size: 15px;',
      '  font-weight: 600;',
      '  color: #111;',
      '}',

      /* Star rating row */
      '.sy-stars {',
      '  display: flex;',
      '  gap: 3px;',
      '  line-height: 1;',
      '}',

      /* Individual star character */
      '.sy-star {',
      '  font-size: 18px;',
      '  color: #e0e0e0;',
      '}',

      '.sy-star.sy-filled {',
      '  color: #FBBC05;',
      '}',

      /* Review body text */
      '.sy-text {',
      '  font-size: 15px;',
      '  line-height: 1.6;',
      '  color: #333;',
      '  flex: 1;',
      '}',

      /* Google attribution logo row */
      '.sy-attribution {',
      '  font-size: 12px;',
      '  color: #999;',
      '  display: flex;',
      '  align-items: center;',
      '  gap: 4px;',
      '  margin-top: 4px;',
      '}',

      /* Previous / Next arrow buttons */
      '.sy-btn {',
      '  position: absolute;',
      '  top: 50%;',
      '  transform: translateY(-50%);',
      '  background: ' + config.accentColor + ';',
      '  color: #fff;',
      '  border: none;',
      '  border-radius: 50%;',
      '  width: 40px;',
      '  height: 40px;',
      '  font-size: 18px;',
      '  cursor: pointer;',
      '  display: flex;',
      '  align-items: center;',
      '  justify-content: center;',
      '  box-shadow: 0 2px 8px rgba(0,0,0,0.2);',
      '  transition: opacity 0.2s;',
      '  z-index: 10;',
      '  padding: 0;',
      '  line-height: 1;',
      '}',

      '.sy-btn:hover { opacity: 0.85; }',

      '.sy-btn-prev { left: 8px; }',
      '.sy-btn-next { right: 8px; }',

      /* Dot navigation row */
      '.sy-dots {',
      '  display: flex;',
      '  justify-content: center;',
      '  gap: 8px;',
      '  margin-top: 16px;',
      '}',

      '.sy-dot {',
      '  width: 8px;',
      '  height: 8px;',
      '  border-radius: 50%;',
      '  background: #ccc;',
      '  border: none;',
      '  padding: 0;',
      '  cursor: pointer;',
      '  transition: background 0.2s, transform 0.2s;',
      '}',

      '.sy-dot.sy-active {',
      '  background: ' + config.accentColor + ';',
      '  transform: scale(1.3);',
      '}'

    ].join('\n');

    document.head.appendChild(style);
  }

  /* --------------------------------------------------------------------------
     3. HELPERS — star rendering, text truncation, DOM creation
     -------------------------------------------------------------------------- */

  /* Build a row of 5 star spans, filled up to rating */
  function buildStars(rating) {
    var container = document.createElement('div');
    container.className = 'sy-stars';
    container.setAttribute('aria-label', rating + ' out of 5 stars');

    for (var i = 1; i <= 5; i++) {
      var star = document.createElement('span');
      star.className = 'sy-star' + (i <= rating ? ' sy-filled' : '');
      star.setAttribute('aria-hidden', 'true');
      star.textContent = '\u2605'; // ★
      container.appendChild(star);
    }
    return container;
  }

  /* Truncate review text to ~200 characters at a word boundary */
  function truncate(text, max) {
    max = max || 200;
    if (!text || text.length <= max) return text || '';
    return text.slice(0, max).replace(/\s\S*$/, '') + '\u2026'; // …
  }

  /* Get the first letter of the author name for the avatar */
  function initial(name) {
    return (name || '?').charAt(0).toUpperCase();
  }

  /* --------------------------------------------------------------------------
     4. CARD BUILDER — creates a single .sy-card element from a review object
        review = { author, rating, text, photo (optional initial override) }
     -------------------------------------------------------------------------- */

  function buildCard(review) {
    var card = document.createElement('div');
    card.className = 'sy-card';
    card.setAttribute('role', 'article');

    /* Author row */
    var authorRow = document.createElement('div');
    authorRow.className = 'sy-author';

    var avatar = document.createElement('div');
    avatar.className = 'sy-avatar';
    avatar.setAttribute('aria-hidden', 'true');
    avatar.textContent = review.photo || initial(review.author);

    var name = document.createElement('div');
    name.className = 'sy-name';
    name.textContent = review.author || 'Anonymous';

    authorRow.appendChild(avatar);
    authorRow.appendChild(name);

    /* Stars */
    var stars = buildStars(review.rating || 5);

    /* Review text */
    var text = document.createElement('p');
    text.className = 'sy-text';
    text.textContent = truncate(review.text);

    /* Google attribution */
    var attribution = document.createElement('div');
    attribution.className = 'sy-attribution';
    attribution.textContent = 'Posted on Google';

    card.appendChild(authorRow);
    card.appendChild(stars);
    card.appendChild(text);
    card.appendChild(attribution);

    return card;
  }

  /* --------------------------------------------------------------------------
     5. CAROUSEL — builds the full widget from an array of review objects
     -------------------------------------------------------------------------- */

  function buildCarousel(reviews) {
    var current = 0;
    var total = reviews.length;
    var autoplayTimer = null;
    var touchStartX = 0;

    /* Outer wrapper — this is the region screen readers announce */
    var wrapper = document.createElement('div');
    wrapper.className = 'sy-carousel';
    wrapper.setAttribute('role', 'region');
    wrapper.setAttribute('aria-label', 'Customer reviews');
    wrapper.setAttribute('aria-roledescription', 'carousel');

    /* Sliding track */
    var track = document.createElement('div');
    track.className = 'sy-track';

    for (var i = 0; i < total; i++) {
      var card = buildCard(reviews[i]);
      card.setAttribute('aria-label', 'Review ' + (i + 1) + ' of ' + total);
      track.appendChild(card);
    }

    wrapper.appendChild(track);

    /* --- Previous button --- */
    var btnPrev = document.createElement('button');
    btnPrev.className = 'sy-btn sy-btn-prev';
    btnPrev.setAttribute('aria-label', 'Previous review');
    btnPrev.innerHTML = '&#8249;'; // ‹
    wrapper.appendChild(btnPrev);

    /* --- Next button --- */
    var btnNext = document.createElement('button');
    btnNext.className = 'sy-btn sy-btn-next';
    btnNext.setAttribute('aria-label', 'Next review');
    btnNext.innerHTML = '&#8250;'; // ›
    wrapper.appendChild(btnNext);

    /* --- Dot navigation --- */
    var dotsRow = document.createElement('div');
    dotsRow.className = 'sy-dots';
    dotsRow.setAttribute('role', 'tablist');
    dotsRow.setAttribute('aria-label', 'Review navigation');

    var dots = [];
    for (var d = 0; d < total; d++) {
      var dot = document.createElement('button');
      dot.className = 'sy-dot' + (d === 0 ? ' sy-active' : '');
      dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-label', 'Go to review ' + (d + 1));
      dot.setAttribute('aria-selected', d === 0 ? 'true' : 'false');
      dots.push(dot);
      dotsRow.appendChild(dot);
    }

    wrapper.appendChild(dotsRow);

    /* --- Slide function: move track and update dots --- */
    function goTo(index) {
      /* Wrap around */
      if (index < 0) index = total - 1;
      if (index >= total) index = 0;

      current = index;
      track.style.transform = 'translateX(-' + (current * 100) + '%)';

      for (var k = 0; k < dots.length; k++) {
        dots[k].className = 'sy-dot' + (k === current ? ' sy-active' : '');
        dots[k].setAttribute('aria-selected', k === current ? 'true' : 'false');
      }
    }

    /* --- Button click handlers --- */
    btnPrev.onclick = function () {
      stopAutoplay();
      goTo(current - 1);
    };

    btnNext.onclick = function () {
      stopAutoplay();
      goTo(current + 1);
    };

    /* --- Dot click handlers (closure captures index d) --- */
    (function attachDotHandlers() {
      for (var j = 0; j < dots.length; j++) {
        (function (idx) {
          dots[idx].onclick = function () {
            stopAutoplay();
            goTo(idx);
          };
        }(j));
      }
    }());

    /* --- Autoplay --- */
    function startAutoplay() {
      if (!config.autoplayMs) return;
      autoplayTimer = setInterval(function () {
        goTo(current + 1);
      }, config.autoplayMs);
    }

    function stopAutoplay() {
      if (autoplayTimer) {
        clearInterval(autoplayTimer);
        autoplayTimer = null;
      }
    }

    /* Pause on hover */
    wrapper.onmouseenter = function () { stopAutoplay(); };
    wrapper.onmouseleave = function () { startAutoplay(); };

    /* --- Touch / swipe support --- */
    wrapper.addEventListener('touchstart', function (e) {
      touchStartX = e.changedTouches[0].screenX;
    }, { passive: true });

    wrapper.addEventListener('touchend', function (e) {
      var diff = touchStartX - e.changedTouches[0].screenX;
      if (Math.abs(diff) > 40) {
        stopAutoplay();
        goTo(diff > 0 ? current + 1 : current - 1);
      }
    }, { passive: true });

    /* Start autoplay after build */
    startAutoplay();

    return wrapper;
  }

  /* --------------------------------------------------------------------------
     6. FETCH — get reviews from the proxy, fall back to config.fallbackReviews
     -------------------------------------------------------------------------- */

  function fetchAndRender() {
    /* Find the target element first — bail early if it doesn't exist */
    var target = document.getElementById(config.targetId);
    if (!target) {
      console.warn('[ReviewsCarousel] No element found with id="' + config.targetId + '"');
      return;
    }

    /* No proxy configured → use fallback immediately */
    if (!config.proxyUrl) {
      render(target, config.fallbackReviews);
      return;
    }

    /* Fetch from proxy */
    var xhr = new XMLHttpRequest();
    xhr.open('GET', config.proxyUrl, true);
    xhr.timeout = 6000; // 6 second timeout

    xhr.onload = function () {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          var data = JSON.parse(xhr.responseText);
          /* Filter by minRating and cap at maxReviews */
          var filtered = [];
          for (var i = 0; i < data.length; i++) {
            if (data[i].rating >= config.minRating) {
              filtered.push(data[i]);
              if (filtered.length >= config.maxReviews) break;
            }
          }
          render(target, filtered.length > 0 ? filtered : config.fallbackReviews);
        } catch (e) {
          console.warn('[ReviewsCarousel] Failed to parse proxy response, using fallback.');
          render(target, config.fallbackReviews);
        }
      } else {
        console.warn('[ReviewsCarousel] Proxy returned status ' + xhr.status + ', using fallback.');
        render(target, config.fallbackReviews);
      }
    };

    xhr.onerror = xhr.ontimeout = function () {
      console.warn('[ReviewsCarousel] Proxy request failed or timed out, using fallback.');
      render(target, config.fallbackReviews);
    };

    xhr.send();
  }

  /* --------------------------------------------------------------------------
     7. RENDER — replace the target element with the finished carousel
     -------------------------------------------------------------------------- */

  function render(target, reviews) {
    if (!reviews || reviews.length === 0) {
      console.warn('[ReviewsCarousel] No reviews to display.');
      return;
    }

    injectStyles();

    var carousel = buildCarousel(reviews);

    /* Replace the target element in the DOM */
    target.parentNode.replaceChild(carousel, target);
  }

  /* --------------------------------------------------------------------------
     8. INIT — run after DOM is ready
     -------------------------------------------------------------------------- */

  function init() {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fetchAndRender);
    } else {
      fetchAndRender();
    }
  }

  init();

}());
