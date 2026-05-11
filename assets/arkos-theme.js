(function () {
  var focusableSelector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])'
  ].join(',');

  var activeDrawer = null;
  var activeTrigger = null;
  var predictiveTimer = null;
  var predictiveController = null;

  function getFocusable(drawer) {
    return Array.prototype.slice.call(drawer.querySelectorAll(focusableSelector)).filter(function (element) {
      return element.offsetParent !== null || element === document.activeElement;
    });
  }

  function closeDrawer() {
    if (!activeDrawer) {
      return;
    }

    activeDrawer.setAttribute('aria-hidden', 'true');
    if (activeTrigger) {
      activeTrigger.setAttribute('aria-expanded', 'false');
    }
    document.body.classList.remove('arkos-drawer-open');

    if (activeTrigger && typeof activeTrigger.focus === 'function') {
      activeTrigger.focus();
    }

    activeDrawer = null;
    activeTrigger = null;
  }

  function openDrawer(drawer, trigger) {
    if (!drawer) {
      return;
    }

    if (activeDrawer && activeDrawer !== drawer) {
      closeDrawer();
    }

    activeDrawer = drawer;
    activeTrigger = trigger;
    drawer.setAttribute('aria-hidden', 'false');
    trigger.setAttribute('aria-expanded', 'true');
    document.body.classList.add('arkos-drawer-open');

    window.setTimeout(function () {
      var autofocus = drawer.querySelector('[data-arkos-autofocus]');
      var panel = drawer.querySelector('.arkos-drawer__panel');
      var target = autofocus || panel || drawer;

      if (target && typeof target.focus === 'function') {
        target.focus();
      }
    }, 40);
  }

  function handleTriggerClick(event) {
    var trigger = event.currentTarget;
    var drawerId = trigger.getAttribute('data-arkos-drawer-open');
    var drawer = document.getElementById(drawerId);

    if (!drawer) {
      return;
    }

    event.preventDefault();
    openDrawer(drawer, trigger);
  }

  function handleDocumentKeydown(event) {
    if (!activeDrawer) {
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      closeDrawer();
      return;
    }

    if (event.key !== 'Tab') {
      return;
    }

    var focusable = getFocusable(activeDrawer);

    if (!focusable.length) {
      event.preventDefault();
      return;
    }

    var first = focusable[0];
    var last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  function initDrawers() {
    var triggers = document.querySelectorAll('[data-arkos-drawer-open]');
    var closeButtons = document.querySelectorAll('[data-arkos-drawer-close]');

    triggers.forEach(function (trigger) {
      trigger.addEventListener('click', handleTriggerClick);
    });

    closeButtons.forEach(function (button) {
      button.addEventListener('click', closeDrawer);
    });

    document.addEventListener('keydown', handleDocumentKeydown);
  }

  function escapeHtml(value) {
    return String(value || '').replace(/[&<>"']/g, function (character) {
      return {
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        '"': '&quot;',
        "'": '&#39;'
      }[character];
    });
  }

  function getProductMarkup(product) {
    var image = product.featured_image || {};
    var fallbackImageUrl = typeof product.image === 'string' ? product.image : '';
    var rawImageUrl = image.url || fallbackImageUrl;
    var imageUrl = rawImageUrl
      ? rawImageUrl + (rawImageUrl.indexOf('?') === -1 ? '?width=112' : '&width=112')
      : '';
    var imageMarkup = rawImageUrl
      ? '<img src="' + escapeHtml(imageUrl) + '" alt="' + escapeHtml(image.alt || product.title) + '" loading="lazy">'
      : '<span class="predictive-search__placeholder"><i class="fa-solid fa-spray-can-sparkles" aria-hidden="true"></i></span>';

    var priceMarkup = product.price && product.price !== '0.00'
      ? '<small>' + escapeHtml(product.price) + '</small>'
      : '<small>View details</small>';

    return '<a class="predictive-search__item" href="' + escapeHtml(product.url) + '">' +
      '<span class="predictive-search__image">' + imageMarkup + '</span>' +
      '<span><strong>' + escapeHtml(product.title) + '</strong>' + priceMarkup + '</span>' +
      '</a>';
  }

  function getTextResultMarkup(result, iconClass) {
    return '<a class="predictive-search__text" href="' + escapeHtml(result.url) + '">' +
      '<i class="' + iconClass + '" aria-hidden="true"></i>' +
      '<span>' + escapeHtml(result.title || result.text || result.query) + '</span>' +
      '</a>';
  }

  function renderPredictiveResults(resultsElement, statusElement, data, query) {
    var resources = data.resources && data.resources.results ? data.resources.results : {};
    var products = resources.products || [];
    var collections = resources.collections || [];
    var pages = resources.pages || [];
    var queries = resources.queries || [];
    var total = products.length + collections.length + pages.length + queries.length;
    var markup = '';

    if (!total) {
      resultsElement.innerHTML = '<p class="predictive-search__status">No matches yet. Try chain, rust, polish, or wash.</p>';
      statusElement.textContent = 'No predictive search results found.';
      return;
    }

    if (products.length) {
      markup += '<div class="predictive-search__group"><h3>Products</h3><div class="predictive-search__items">';
      markup += products.slice(0, 5).map(getProductMarkup).join('');
      markup += '</div></div>';
    }

    if (collections.length || pages.length || queries.length) {
      markup += '<div class="predictive-search__group"><h3>Explore</h3><div class="predictive-search__links">';
      markup += collections.slice(0, 3).map(function (item) {
        return getTextResultMarkup(item, 'fa-solid fa-layer-group');
      }).join('');
      markup += pages.slice(0, 3).map(function (item) {
        return getTextResultMarkup(item, 'fa-solid fa-file-lines');
      }).join('');
      markup += queries.slice(0, 3).map(function (item) {
        return getTextResultMarkup(item, 'fa-solid fa-magnifying-glass');
      }).join('');
      markup += '</div></div>';
    }

    markup += '<a class="predictive-search__all" href="/search?q=' + encodeURIComponent(query) + '&type=product">' +
      '<span>View all results</span><i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a>';

    resultsElement.innerHTML = markup;
    statusElement.textContent = total + ' predictive search result' + (total === 1 ? '' : 's') + ' available.';
  }

  function handlePredictiveInput(event) {
    var input = event.currentTarget;
    var query = input.value.trim();
    var drawer = input.closest('.arkos-drawer');
    var resultsElement = drawer ? drawer.querySelector('[data-arkos-predictive-results]') : null;
    var statusElement = drawer ? drawer.querySelector('[data-arkos-predictive-status]') : null;

    if (!resultsElement || !statusElement) {
      return;
    }

    window.clearTimeout(predictiveTimer);

    if (predictiveController) {
      predictiveController.abort();
      predictiveController = null;
    }

    if (query.length < 2) {
      resultsElement.innerHTML = '';
      statusElement.textContent = 'Type to search the VETEK range.';
      return;
    }

    statusElement.textContent = 'Searching...';

    predictiveTimer = window.setTimeout(function () {
      predictiveController = new AbortController();

      window.fetch('/search/suggest.json?q=' + encodeURIComponent(query) + '&resources[type]=product,collection,page,query&resources[limit]=6', {
        signal: predictiveController.signal,
        headers: {
          'Accept': 'application/json'
        }
      })
        .then(function (response) {
          if (!response.ok) {
            throw new Error('Predictive search failed');
          }
          return response.json();
        })
        .then(function (data) {
          renderPredictiveResults(resultsElement, statusElement, data, query);
        })
        .catch(function (error) {
          if (error.name === 'AbortError') {
            return;
          }

          resultsElement.innerHTML = '<p class="predictive-search__status">Search suggestions are unavailable. Submit your search to view results.</p>';
          statusElement.textContent = 'Predictive search unavailable.';
        });
    }, 180);
  }

  function initPredictiveSearch() {
    var inputs = document.querySelectorAll('[data-arkos-predictive-input]');

    inputs.forEach(function (input) {
      input.addEventListener('input', handlePredictiveInput);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      initDrawers();
      initPredictiveSearch();
    });
  } else {
    initDrawers();
    initPredictiveSearch();
  }
})();
