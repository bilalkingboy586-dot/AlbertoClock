/* ==========================================================================
   Alberto Watch Company — Single-Page Application Controller
   ========================================================================== */

(function () {
  'use strict';

  // Graceful Element.closest polyfill for legacy browsers (IE11)
  if (!Element.prototype.matches) {
    Element.prototype.matches = Element.prototype.msMatchesSelector || Element.prototype.webkitMatchesSelector;
  }
  if (!Element.prototype.closest) {
    Element.prototype.closest = function (s) {
      var el = this;
      do {
        if (el.matches(s)) return el;
        el = el.parentElement || el.parentNode;
      } while (el !== null && el.nodeType === 1);
      return null;
    };
  }

  function safeScrollTop() {
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      window.scrollTo(0, 0);
    }
  }

  var DATA = window.ALBERTO_DATA;
  var state = {
    currentRoute: 'home',
    continuousMode: false,
    lineupFilter: 'all',
    brandFilter: 'all',
    priceTierFilter: 'all',
    searchQuery: '',
    compareIds: [],
    techFilter: 'mechanical',
    galleryCat: 'all',
    activeVideoId: (DATA.galleryVideos && DATA.galleryVideos[0]) ? DATA.galleryVideos[0].id : '',
    videoPlaying: true,
    soundEnabled: false,
    priceLineup: 'all',
    priceSort: 'lineup',
    selectedStoreId: DATA.stores[0].id,
    storeSearch: '',
    userCoords: null,
    locationLabel: 'Detecting location...'
  };

  // DOM Elements
  var views = Array.prototype.slice.call(document.querySelectorAll('.spa-view'));
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.nav-link'));
  var mainNav = document.getElementById('mainNav');
  var navToggle = document.getElementById('navToggle');

  /* ------------------------------------------------------------------------
     1. Visitor Counter (Top-Right beside Logo Image)
     ------------------------------------------------------------------------ */
  function initVisitorCounter() {
    var countEl = document.getElementById('visitorCount');
    if (!countEl) return;
    var baseCount = 1481;
    try {
      var stored = parseInt(localStorage.getItem('alberto_visitor_count'), 10);
      var nextCount = isNaN(stored) || stored < baseCount ? baseCount + 1 : stored + 1;
      localStorage.setItem('alberto_visitor_count', String(nextCount));
      countEl.textContent = formatNumber(nextCount);
    } catch (e) {
      countEl.textContent = '1,482';
    }
  }

  function formatNumber(n) {
    return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  function formatPrice(amount) {
    return '$' + formatNumber(amount);
  }

  /* ------------------------------------------------------------------------
     2. SPA Router with Fade-In / Fade-Out View Transitions & Clicked Nav State
     ------------------------------------------------------------------------ */
  function navigateTo(route, options) {
    options = options || {};
    var validRoutes = ['home', 'products', 'technology', 'pricelist', 'gallery', 'locator', 'support', 'about', 'contact', 'sitemap'];
    if (validRoutes.indexOf(route) === -1) {
      route = 'home';
    }

    if (route === 'products') {
      if (options.lineup) state.lineupFilter = options.lineup;
      if (options.brand) state.brandFilter = options.brand;
      syncProductsControls();
      renderProducts();
    } else if (route === 'technology') {
      renderTechnology();
    } else if (route === 'pricelist') {
      renderPriceList();
    } else if (route === 'gallery') {
      renderGallery();
    } else if (route === 'locator') {
      renderStores();
    } else if (route === 'support' && options.supportTab) {
      var supSelect = document.getElementById('supService');
      if (options.supportTab === 'appraisal' && supSelect) {
        supSelect.value = 'Certified Insurance Appraisal';
      } else if (options.supportTab === 'repair' && supSelect) {
        supSelect.value = 'Full Mechanical Overhaul';
      } else if (options.supportTab === 'faq') {
        setTimeout(function () {
          var faqEl = document.getElementById('supportFaq');
          if (faqEl && faqEl.scrollIntoView) faqEl.scrollIntoView({ behavior: 'smooth' });
        }, 250);
      }
    }

    var currentEl = document.querySelector('.spa-view.active');
    var targetEl = document.getElementById('view-' + route);
    state.currentRoute = route;

    // Update active & clicked states on navigation links
    navLinks.forEach(function (link) {
      var linkRoute = link.getAttribute('data-route');
      if (linkRoute === route) {
        link.classList.add('active');
        link.classList.add('clicked-item');
      } else {
        link.classList.remove('active');
      }
    });

    // Close mobile menu and dropdowns
    closeAllMenus();

    // Update URL hash cleanly without jarring jump
    var targetHash = '#' + route;
    if (route === 'products' && state.lineupFilter !== 'all') {
      targetHash += '/' + encodeURIComponent(state.lineupFilter.toLowerCase());
    }
    if (window.location.hash !== targetHash && window.history && window.history.replaceState) {
      window.history.replaceState(null, '', targetHash);
    }

    if (!targetEl) return;
    if (state.continuousMode) {
      views.forEach(function (v) { v.classList.remove('fading-out'); v.classList.add('active'); });
      try {
        targetEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } catch (err) {
        targetEl.scrollIntoView(true);
      }
      return;
    }

    if (currentEl && currentEl !== targetEl) {
      currentEl.classList.add('fading-out');
      setTimeout(function () {
        currentEl.classList.remove('active', 'fading-out');
        targetEl.classList.add('active');
        safeScrollTop();
      }, 180);
    } else {
      views.forEach(function (v) { v.classList.remove('active', 'fading-out'); });
      targetEl.classList.add('active');
      safeScrollTop();
    }
  }

  function closeAllMenus() {
    if (mainNav) mainNav.classList.remove('mobile-open');
    if (navToggle) navToggle.setAttribute('aria-expanded', 'false');
    var openDropdowns = document.querySelectorAll('.nav-item.has-dropdown.open');
    Array.prototype.forEach.call(openDropdowns, function (el) {
      el.classList.remove('open');
      var trigger = el.querySelector('.nav-link');
      if (trigger) trigger.setAttribute('aria-expanded', 'false');
    });
  }

  function initNavigation() {
    // Handle all elements with data-route
    document.addEventListener('click', function (e) {
      var routeEl = e.target.closest('[data-route]');
      if (routeEl) {
        e.preventDefault();
        routeEl.classList.add('clicked-item');

        // On mobile, allow tapping parent dropdown to toggle submenu or navigate
        var parentDropdown = routeEl.closest('.nav-item.has-dropdown');
        if (window.innerWidth <= 960 && parentDropdown && routeEl.classList.contains('nav-link')) {
          var alreadyOpen = parentDropdown.classList.contains('open');
          if (!alreadyOpen) {
            parentDropdown.classList.add('open');
            routeEl.setAttribute('aria-expanded', 'true');
            return;
          }
        }

        var route = routeEl.getAttribute('data-route');
        var lineup = routeEl.getAttribute('data-lineup');
        var supportTab = routeEl.getAttribute('data-support-tab');
        navigateTo(route, {
          lineup: lineup || (route === 'products' ? state.lineupFilter : null),
          supportTab: supportTab
        });
        return;
      }

      var navTargetBtn = e.target.closest('[data-nav-target]');
      if (navTargetBtn) {
        var target = navTargetBtn.getAttribute('data-nav-target');
        var targetLineup = navTargetBtn.getAttribute('data-lineup');
        navigateTo(target, { lineup: targetLineup });
        return;
      }

      var lineupCard = e.target.closest('[data-select-lineup]');
      if (lineupCard) {
        var chosenLineup = lineupCard.getAttribute('data-select-lineup');
        navigateTo('products', { lineup: chosenLineup, brand: 'all' });
        return;
      }

      var brandChip = e.target.closest('[data-brand-jump]');
      if (brandChip) {
        var chosenBrand = brandChip.getAttribute('data-brand-jump');
        navigateTo('products', { lineup: 'all', brand: chosenBrand });
      }
    });

    if (navToggle) {
      navToggle.addEventListener('click', function () {
        var isOpen = mainNav.classList.toggle('mobile-open');
        navToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
      });
    }

    // Parse initial hash
    parseHashRoute();
    window.addEventListener('hashchange', parseHashRoute);
  }

  function parseHashRoute() {
    var raw = (window.location.hash || '#home').replace(/^#/, '');
    var parts = raw.split('/');
    var route = parts[0] || 'home';
    var lineupMap = {
      'all': 'all',
      'luxury': 'Luxury',
      'vintage': 'Vintage',
      'smart': 'Smart Watches',
      'smart%20watches': 'Smart Watches',
      'clocks': 'Clocks'
    };
    var lineup = parts[1] ? (lineupMap[parts[1].toLowerCase()] || 'all') : null;
    navigateTo(route, { lineup: lineup });
  }

  /* ------------------------------------------------------------------------
     3. Products Catalog & Watch Details Popup Window
     ------------------------------------------------------------------------ */
  function syncProductsControls() {
    var tabs = document.querySelectorAll('#lineupTabs .tab-btn');
    Array.prototype.forEach.call(tabs, function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-lineup') === state.lineupFilter);
    });
    var brandSelect = document.getElementById('brandFilter');
    if (brandSelect) brandSelect.value = state.brandFilter;
    var heading = document.getElementById('productsHeading');
    if (heading) {
      heading.textContent = state.lineupFilter === 'all'
        ? 'All Timepieces & Clocks'
        : state.lineupFilter + ' Line-Up';
    }
  }

  function createProductCardHTML(item) {
    var inCompare = state.compareIds.indexOf(item.id) !== -1;
    return (
      '<article class="product-card" data-watch-id="' + item.id + '" tabindex="0" role="button" aria-label="View details for ' + item.name + '">' +
        '<div class="product-media">' +
          '<img src="' + item.image + '" alt="' + item.brand + ' ' + item.name + '" loading="lazy">' +
          '<span class="product-pill">' + item.lineup + '</span>' +
        '</div>' +
        '<div class="product-body">' +
          '<span class="product-brand">' + item.brand + '</span>' +
          '<h3 class="product-title">' + item.name + '</h3>' +
          '<p class="product-tech-mini">' + item.techLabel + ' · Ref. ' + item.ref + '</p>' +
          '<div class="product-footer">' +
            '<span class="product-price">' + formatPrice(item.price) + '</span>' +
            '<div class="product-actions-row">' +
              '<button type="button" class="btn btn-outline btn-sm compare-toggle-btn' + (inCompare ? ' active' : '') + '" data-compare-id="' + item.id + '">' + (inCompare ? '✓ Added' : '+ Compare') + '</button>' +
              '<span class="btn btn-outline btn-sm">Details</span>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</article>'
    );
  }

  function renderProducts() {
    var grid = document.getElementById('productsGrid');
    var countLabel = document.getElementById('productCountLabel');
    if (!grid) return;

    var q = state.searchQuery.trim().toLowerCase();
    var filtered = DATA.products.filter(function (item) {
      var matchLineup = state.lineupFilter === 'all' || item.lineup === state.lineupFilter;
      var matchBrand = state.brandFilter === 'all' || item.brand === state.brandFilter;
      var matchTier = state.priceTierFilter === 'all' ||
        (state.priceTierFilter === 'under1000' && item.price < 1000) ||
        (state.priceTierFilter === '1000to5000' && item.price >= 1000 && item.price <= 5000) ||
        (state.priceTierFilter === 'over5000' && item.price > 5000);
      var matchSearch = !q || (
        item.name.toLowerCase().indexOf(q) !== -1 ||
        item.brand.toLowerCase().indexOf(q) !== -1 ||
        item.ref.toLowerCase().indexOf(q) !== -1 ||
        item.techLabel.toLowerCase().indexOf(q) !== -1
      );
      return matchLineup && matchBrand && matchTier && matchSearch;
    });

    if (countLabel) {
      countLabel.textContent = 'Showing ' + filtered.length + ' of ' + DATA.products.length + ' timepieces';
    }

    if (filtered.length === 0) {
      grid.innerHTML = '<div class="card-panel" style="grid-column:1/-1;text-align:center;"><p>No timepieces match your current filters. Try selecting "All Line-ups" or clearing your search.</p></div>';
      return;
    }

    grid.innerHTML = filtered.map(createProductCardHTML).join('');
    renderCompareTable();
  }

  function renderCompareTable() {
    var container = document.getElementById('compareTableContainer');
    if (!container) return;
    var items = state.compareIds.map(function (id) {
      return DATA.products.filter(function (p) { return p.id === id; })[0];
    }).filter(Boolean);

    if (!items.length) {
      container.innerHTML = '<div style="padding:18px;color:#9aa3b2;font-size:0.86rem;">No timepieces selected yet. Click <strong>+ Compare</strong> on up to 3 models above.</div>';
      return;
    }

    container.innerHTML =
      '<table class="price-table">' +
        '<thead><tr><th>Specification</th>' + items.map(function (i) { return '<th>' + i.brand + ' — ' + i.name + '</th>'; }).join('') + '</tr></thead>' +
        '<tbody>' +
          '<tr><td>Line-Up</td>' + items.map(function (i) { return '<td>' + i.lineup + '</td>'; }).join('') + '</tr>' +
          '<tr><td>Reference</td>' + items.map(function (i) { return '<td><code>' + i.ref + '</code></td>'; }).join('') + '</tr>' +
          '<tr><td>Movement / Tech</td>' + items.map(function (i) { return '<td>' + i.techLabel + '</td>'; }).join('') + '</tr>' +
          '<tr><td>Case Material</td>' + items.map(function (i) { return '<td>' + i.caseMaterial + '</td>'; }).join('') + '</tr>' +
          '<tr><td>Dimensions</td>' + items.map(function (i) { return '<td>' + i.diameter + '</td>'; }).join('') + '</tr>' +
          '<tr><td>Water Resistance</td>' + items.map(function (i) { return '<td>' + i.waterResistance + '</td>'; }).join('') + '</tr>' +
          '<tr><td>Warranty</td>' + items.map(function (i) { return '<td>' + i.warranty + '</td>'; }).join('') + '</tr>' +
          '<tr><td>Retail Price</td>' + items.map(function (i) { return '<td><strong style="color:#f3df9b;">' + formatPrice(i.price) + '</strong></td>'; }).join('') + '</tr>' +
        '</tbody>' +
      '</table>';
  }

  function initProductFilters() {
    var tabsContainer = document.getElementById('lineupTabs');
    if (tabsContainer) {
      tabsContainer.addEventListener('click', function (e) {
        var btn = e.target.closest('.tab-btn');
        if (!btn) return;
        state.lineupFilter = btn.getAttribute('data-lineup');
        syncProductsControls();
        renderProducts();
      });
    }

    var brandSelect = document.getElementById('brandFilter');
    if (brandSelect) {
      brandSelect.addEventListener('change', function () {
        state.brandFilter = brandSelect.value;
        renderProducts();
      });
    }

    var searchInput = document.getElementById('productSearch');
    if (searchInput) {
      searchInput.addEventListener('input', function () {
        state.searchQuery = searchInput.value;
        renderProducts();
      });
    }

    var priceTierEl = document.getElementById('priceTierFilter');
    if (priceTierEl) {
      priceTierEl.addEventListener('change', function () {
        state.priceTierFilter = priceTierEl.value;
        renderProducts();
      });
    }

    var clearCompareBtn = document.getElementById('clearCompareBtn');
    if (clearCompareBtn) {
      clearCompareBtn.addEventListener('click', function () {
        state.compareIds = [];
        renderProducts();
      });
    }

    // Handle Compare toggle or Watch Details popup
    document.addEventListener('click', function (e) {
      var compareBtn = e.target.closest('[data-compare-id]');
      if (compareBtn) {
        e.stopPropagation();
        var cid = compareBtn.getAttribute('data-compare-id');
        var idx = state.compareIds.indexOf(cid);
        if (idx !== -1) {
          state.compareIds.splice(idx, 1);
        } else {
          if (state.compareIds.length >= 3) state.compareIds.shift();
          state.compareIds.push(cid);
        }
        renderProducts();
        return;
      }

      var card = e.target.closest('[data-watch-id]');
      if (card) {
        openWatchModal(card.getAttribute('data-watch-id'));
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && document.activeElement) {
        if (document.activeElement.hasAttribute('data-watch-id')) {
          openWatchModal(document.activeElement.getAttribute('data-watch-id'));
        } else if (document.activeElement.hasAttribute('data-gallery-idx')) {
          var gIdx = parseInt(document.activeElement.getAttribute('data-gallery-idx'), 10);
          var exhibits = getCombinedGalleryExhibits();
          if (exhibits[gIdx]) openLightboxModal(exhibits[gIdx]);
        }
      }
      if (e.key === 'Escape') {
        closeWatchModal();
        closeLightboxModal();
      }
    });
  }

  /* ------------------------------------------------------------------------
     4. Watch Details Popup Modal & Lightbox Modal
     ------------------------------------------------------------------------ */
  var watchModal = document.getElementById('watchModal');

  function openWatchModal(watchId) {
    var item = DATA.products.filter(function (p) { return p.id === watchId; })[0];
    if (!item || !watchModal) return;

    document.getElementById('modalImg').src = item.image;
    document.getElementById('modalImg').alt = item.brand + ' ' + item.name;
    document.getElementById('modalLineupBadge').textContent = item.lineup;
    document.getElementById('modalBrand').textContent = item.brand;
    document.getElementById('modalTitle').textContent = item.name;
    document.getElementById('modalRef').textContent = 'Reference: ' + item.ref + ' · ' + item.availability;
    document.getElementById('modalPrice').textContent = formatPrice(item.price) + ' USD';
    document.getElementById('modalDesc').textContent = item.description;

    document.getElementById('modalSpecs').innerHTML =
      '<div><dt>Movement / Tech</dt><dd>' + item.techLabel + '</dd></div>' +
      '<div><dt>Case &amp; Material</dt><dd>' + item.caseMaterial + '</dd></div>' +
      '<div><dt>Dimensions</dt><dd>' + item.diameter + '</dd></div>' +
      '<div><dt>Water Resistance</dt><dd>' + item.waterResistance + '</dd></div>' +
      '<div><dt>Warranty</dt><dd>' + item.warranty + '</dd></div>' +
      '<div><dt>Line-Up</dt><dd>' + item.lineup + '</dd></div>';

    var inquireBtn = document.getElementById('modalInquireBtn');
    inquireBtn.onclick = function () {
      closeWatchModal();
      navigateTo('contact');
      var subj = document.getElementById('conSubject');
      if (subj) subj.value = 'Viewing Inquiry: ' + item.brand + ' ' + item.name + ' (' + item.ref + ')';
    };

    watchModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeWatchModal() {
    if (!watchModal || watchModal.hidden) return;
    watchModal.hidden = true;
    document.body.style.overflow = '';
  }

  var lightboxModal = document.getElementById('lightboxModal');
  var lightboxVideoActive = false;

  function openLightboxModal(item) {
    if (!lightboxModal) return;
    var imgEl = document.getElementById('lightboxImg');
    var vidWrap = document.getElementById('lightboxVideoWrap');
    var vidEl = document.getElementById('lightboxVideoEl');
    var vidCanvas = document.getElementById('lightboxVideoCanvas');

    if (item.mediaType === 'video') {
      lightboxVideoActive = true;
      if (imgEl) imgEl.hidden = true;
      if (vidWrap) vidWrap.hidden = false;
      state.activeVideoId = item.id;
      state.videoPlaying = true;
      updateCinemaMeta();
      attachStreamToVideoElement(vidEl, vidCanvas, item.poster, item.videoSrc);
      document.getElementById('lightboxCat').textContent = 'VIDEO REEL · ' + item.category + ' · ' + item.duration;
    } else {
      lightboxVideoActive = false;
      if (vidWrap) vidWrap.hidden = true;
      if (imgEl) {
        imgEl.hidden = false;
        imgEl.src = item.image;
        imgEl.alt = item.title;
      }
      document.getElementById('lightboxCat').textContent = 'STUDIO PHOTOGRAPH · ' + item.category;
    }

    document.getElementById('lightboxTitle').textContent = item.title;
    document.getElementById('lightboxDesc').textContent = item.caption;
    lightboxModal.hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function closeLightboxModal() {
    if (!lightboxModal || lightboxModal.hidden) return;
    lightboxVideoActive = false;
    var vidEl = document.getElementById('lightboxVideoEl');
    if (vidEl && vidEl.pause) {
      try { vidEl.pause(); } catch (e) {}
    }
    lightboxModal.hidden = true;
    document.body.style.overflow = '';
  }

  function initModals() {
    document.getElementById('closeWatchModal').addEventListener('click', closeWatchModal);
    document.getElementById('modalCloseBtn').addEventListener('click', closeWatchModal);
    watchModal.addEventListener('click', function (e) {
      if (e.target === watchModal) closeWatchModal();
    });

    document.getElementById('closeLightboxModal').addEventListener('click', closeLightboxModal);
    lightboxModal.addEventListener('click', function (e) {
      if (e.target === lightboxModal) closeLightboxModal();
    });
  }

  /* ------------------------------------------------------------------------
     5. Technology Showcase
     ------------------------------------------------------------------------ */
  function renderTechnology() {
    var cardsGrid = document.getElementById('techCardsGrid');
    var productsGrid = document.getElementById('techProductsGrid');
    var titleEl = document.getElementById('techSelectedTitle');
    var countEl = document.getElementById('techMatchCount');
    if (!cardsGrid || !productsGrid) return;

    cardsGrid.innerHTML = DATA.technologies.map(function (tech) {
      var activeClass = tech.id === state.techFilter ? ' active' : '';
      return (
        '<button type="button" class="tech-card' + activeClass + '" data-tech-id="' + tech.id + '">' +
          '<span class="tech-badge">' + tech.badge + '</span>' +
          '<h3>' + tech.title + '</h3>' +
          '<p>' + tech.summary + '</p>' +
        '</button>'
      );
    }).join('');

    var selectedTech = DATA.technologies.filter(function (t) { return t.id === state.techFilter; })[0];
    var matchingProducts = DATA.products.filter(function (p) { return p.techId === state.techFilter; });

    if (titleEl && selectedTech) {
      titleEl.textContent = 'Models Featuring ' + selectedTech.title;
    }
    if (countEl) {
      countEl.textContent = matchingProducts.length + (matchingProducts.length === 1 ? ' Model' : ' Models');
    }

    productsGrid.innerHTML = matchingProducts.map(createProductCardHTML).join('');

    var matrixBody = document.getElementById('techMatrixBody');
    if (matrixBody) {
      matrixBody.innerHTML = DATA.technologies.map(function (t) {
        return (
          '<tr>' +
            '<td><strong>' + t.title + '</strong></td>' +
            '<td>' + t.powerSource + '</td>' +
            '<td>' + t.accuracy + '</td>' +
            '<td>' + t.secondsMotion + '</td>' +
            '<td>' + t.serviceInterval + '</td>' +
          '</tr>'
        );
      }).join('');
    }
  }

  function initTechnology() {
    var cardsGrid = document.getElementById('techCardsGrid');
    if (!cardsGrid) return;
    cardsGrid.addEventListener('click', function (e) {
      var card = e.target.closest('[data-tech-id]');
      if (!card) return;
      state.techFilter = card.getAttribute('data-tech-id');
      renderTechnology();
    });
  }

  /* ------------------------------------------------------------------------
     6. Price List Table
     ------------------------------------------------------------------------ */
  function renderPriceList() {
    var tbody = document.getElementById('priceTableBody');
    if (!tbody) return;

    var list = DATA.products.filter(function (item) {
      return state.priceLineup === 'all' || item.lineup === state.priceLineup;
    }).slice();

    if (state.priceSort === 'price-asc') {
      list.sort(function (a, b) { return a.price - b.price; });
    } else if (state.priceSort === 'price-desc') {
      list.sort(function (a, b) { return b.price - a.price; });
    } else if (state.priceSort === 'brand') {
      list.sort(function (a, b) { return a.brand.localeCompare(b.brand); });
    }

    tbody.innerHTML = list.map(function (item) {
      var statusClass = item.availability === 'In Stock' ? 'in-stock' : 'limited';
      return (
        '<tr>' +
          '<td><code>' + item.ref + '</code></td>' +
          '<td><strong>' + item.name + '</strong><br><small style="color:#9aa3b2">' + item.brand + '</small></td>' +
          '<td>' + item.lineup + '</td>' +
          '<td>' + item.techLabel + '</td>' +
          '<td><span class="status-pill ' + statusClass + '">' + item.availability + '</span></td>' +
          '<td class="text-right"><strong>' + formatPrice(item.price) + '</strong></td>' +
          '<td class="text-center"><button type="button" class="btn btn-outline btn-sm" data-watch-id="' + item.id + '">Details</button></td>' +
        '</tr>'
      );
    }).join('');
  }

  function initPriceList() {
    var lineupEl = document.getElementById('priceLineupFilter');
    var sortEl = document.getElementById('priceSort');
    var printBtn = document.getElementById('printPriceListBtn');

    if (lineupEl) {
      lineupEl.addEventListener('change', function () {
        state.priceLineup = lineupEl.value;
        renderPriceList();
      });
    }
    if (sortEl) {
      sortEl.addEventListener('change', function () {
        state.priceSort = sortEl.value;
        renderPriceList();
      });
    }
    if (printBtn) {
      printBtn.addEventListener('click', function () {
        window.print();
      });
    }
  }

  /* ------------------------------------------------------------------------
     7. Gallery Exhibition (Videos & Studio Images + Motion Stream Engine)
     ------------------------------------------------------------------------ */
  var videoFrameHandle = null;
  var videoStartTime = Date.now();
  var lastTickSecond = -1;
  var audioCtx = null;

  function playMechanicalTick(scene) {
    if (!state.soundEnabled) return;
    try {
      var AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtx) audioCtx = new AudioCtor();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      var osc = audioCtx.createOscillator();
      var gain = audioCtx.createGain();
      osc.type = scene === 'pendulum' ? 'sine' : 'triangle';
      osc.frequency.value = scene === 'pendulum' ? 523.25 : 1480;
      gain.gain.setValueAtTime(0.03, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + (scene === 'pendulum' ? 0.25 : 0.04));
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + (scene === 'pendulum' ? 0.26 : 0.05));
    } catch (e) {}
  }

  function drawGear(ctx, x, y, radius, teeth, angle, color) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, radius - 5, 0, Math.PI * 2);
    ctx.stroke();
    for (var i = 0; i < teeth; i++) {
      var a = (i / teeth) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (radius - 5), Math.sin(a) * (radius - 5));
      ctx.lineTo(Math.cos(a) * (radius + 4), Math.sin(a) * (radius + 4));
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(-(radius - 6), 0);
    ctx.lineTo(radius - 6, 0);
    ctx.moveTo(0, -(radius - 6));
    ctx.lineTo(0, radius - 6);
    ctx.stroke();
    ctx.fillStyle = '#e11d48';
    ctx.beginPath();
    ctx.arc(0, 0, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  var slideImageCache = {};

  function preloadCinemaSlides() {
    var vids = DATA.galleryVideos || [];
    vids.forEach(function (v) {
      (v.slides || []).forEach(function (s) {
        if (!slideImageCache[s.src]) {
          var img = new Image();
          img.src = s.src;
          slideImageCache[s.src] = img;
        }
      });
    });
  }

  function drawCoverKenBurns(ctx, img, width, height, progress, panDir) {
    if (!img || !img.complete || !img.naturalWidth) return false;
    var scale = 1.05 + progress * 0.11;
    var imgRatio = img.naturalWidth / img.naturalHeight;
    var boxRatio = width / height;
    var drawW, drawH;
    if (imgRatio > boxRatio) {
      drawH = height * scale;
      drawW = drawH * imgRatio;
    } else {
      drawW = width * scale;
      drawH = drawW / imgRatio;
    }
    var panX = (progress - 0.5) * 28 * panDir;
    var panY = (progress - 0.5) * 14 * (-panDir);
    var x = (width - drawW) / 2 + panX;
    var y = (height - drawH) / 2 + panY;
    ctx.drawImage(img, x, y, drawW, drawH);
    return true;
  }

  function renderHorologyScene(ctx, width, height, videoObj, t) {
    var grad = ctx.createRadialGradient(width * 0.5, height * 0.45, 30, width * 0.5, height * 0.5, width * 0.65);
    grad.addColorStop(0, '#1f2838');
    grad.addColorStop(1, '#07090e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    var slides = (videoObj && videoObj.slides) ? videoObj.slides : [];
    var slideDur = 5.5;
    var totalDur = Math.max(slides.length * slideDur, slideDur);
    var loopT = t % totalDur;
    var idx = slides.length ? Math.floor(loopT / slideDur) % slides.length : 0;
    var nextIdx = slides.length ? (idx + 1) % slides.length : 0;
    var localProg = (loopT % slideDur) / slideDur;

    // 1. Render Ken Burns photo slide + smooth crossfade into next slide
    var drewSlide = false;
    if (slides.length) {
      var curImg = slideImageCache[slides[idx].src];
      var nextImg = slideImageCache[slides[nextIdx].src];
      drewSlide = drawCoverKenBurns(ctx, curImg, width, height, localProg, idx % 2 === 0 ? 1 : -1);
      if (localProg > 0.8 && nextImg && nextImg.complete && nextImg.naturalWidth) {
        ctx.save();
        ctx.globalAlpha = (localProg - 0.8) / 0.2;
        drawCoverKenBurns(ctx, nextImg, width, height, 0, nextIdx % 2 === 0 ? 1 : -1);
        ctx.restore();
      }
    }

    // Fallback vector showcase if image still loading
    if (!drewSlide) {
      drawGear(ctx, width / 2 - 90, height / 2, 62, 18, t * 0.7, '#d4af37');
      drawGear(ctx, width / 2 + 85, height / 2, 48, 14, -t * 0.95, '#94a3b8');
    }

    // 2. Luxury vignette & subtle crystal light sweep
    var vig = ctx.createRadialGradient(width * 0.5, height * 0.48, width * 0.18, width * 0.5, height * 0.5, width * 0.65);
    vig.addColorStop(0, 'rgba(0,0,0,0.02)');
    vig.addColorStop(1, 'rgba(5,7,11,0.72)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);

    // Subtle golden bokeh dust motes
    ctx.save();
    for (var b = 0; b < 6; b++) {
      var bx = ((b * 155 + t * (14 + b * 3)) % (width + 60)) - 30;
      var by = 70 + ((b * 67 + Math.sin(t * 0.7 + b) * 28) % (height - 150));
      ctx.fillStyle = 'rgba(243, 223, 155, 0.14)';
      ctx.beginPath();
      ctx.arc(bx, by, 4 + (b % 3) * 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Diagonal light shimmer sweep
    var shimmerX = ((t * 110) % (width + 260)) - 130;
    var shimGrad = ctx.createLinearGradient(shimmerX - 40, 0, shimmerX + 40, height);
    shimGrad.addColorStop(0, 'rgba(255,255,255,0)');
    shimGrad.addColorStop(0.5, 'rgba(255,244,210,0.11)');
    shimGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = shimGrad;
    ctx.fillRect(0, 0, width, height);

    // 3. Precision Micro-Escapement Corner Watermark (Live Motion)
    ctx.save();
    ctx.globalAlpha = 0.72;
    drawGear(ctx, width - 58, 58, 22, 12, t * 1.1, '#d4af37');
    ctx.strokeStyle = '#f3df9b';
    ctx.lineWidth = 1.5;
    var secA = (t * 0.75) - Math.PI / 2;
    ctx.beginPath();
    ctx.moveTo(width - 58, 58);
    ctx.lineTo(width - 58 + Math.cos(secA) * 18, 58 + Math.sin(secA) * 18);
    ctx.stroke();
    ctx.restore();

    // 4. Cinematic Lower-Third Subtitle Bar
    var barGrad = ctx.createLinearGradient(0, height - 92, 0, height);
    barGrad.addColorStop(0, 'rgba(7,9,13,0)');
    barGrad.addColorStop(0.55, 'rgba(7,9,13,0.82)');
    barGrad.addColorStop(1, 'rgba(7,9,13,0.95)');
    ctx.fillStyle = barGrad;
    ctx.fillRect(0, height - 92, width, 92);

    var subtitleText = (slides[idx] && slides[idx].subtitle) ? slides[idx].subtitle : (videoObj ? videoObj.title : 'Alberto Watch Company');
    ctx.fillStyle = '#d4af37';
    ctx.font = 'bold 11px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('ALBERTO HOROLOGICAL CINEMA  ·  CHAPTER ' + (idx + 1) + '/' + Math.max(slides.length, 1), 22, height - 42);

    ctx.fillStyle = '#f8f5ee';
    ctx.font = 'bold 18px Georgia, serif';
    ctx.fillText(subtitleText, 22, height - 18);

    ctx.fillStyle = '#f3df9b';
    ctx.font = '12px monospace';
    ctx.textAlign = 'right';
    ctx.fillText('00:' + String(Math.floor(loopT)).padStart(2, '0') + ' / 00:' + String(Math.round(totalDur)).padStart(2, '0'), width - 22, height - 18);

    var fillEl = document.getElementById('videoProgressFill');
    if (fillEl) {
      fillEl.style.width = ((loopT / totalDur) * 100).toFixed(1) + '%';
    }
  }

  function attachStreamToVideoElement(videoEl, canvasEl, posterUrl, videoSrc) {
    if (!videoEl || !canvasEl) return;
    if (posterUrl) videoEl.poster = posterUrl;

    if (videoSrc) {
      if (videoEl.getAttribute('data-video-src') !== videoSrc || videoEl.srcObject) {
        try { videoEl.srcObject = null; } catch (e) {}
        videoEl.src = videoSrc;
        videoEl.setAttribute('data-video-src', videoSrc);
        videoEl.load();
      }
      videoEl.hidden = false;
      try {
        if (state.videoPlaying) {
          var playPromise = videoEl.play();
          if (playPromise && playPromise.catch) playPromise.catch(function () {});
        } else {
          videoEl.pause();
        }
      } catch (e) {}
      return;
    }

    if (videoEl.hasAttribute('data-video-src')) {
      videoEl.removeAttribute('data-video-src');
      videoEl.removeAttribute('src');
      try { videoEl.load(); } catch (e) {}
    }

    var canStream = typeof canvasEl.captureStream === 'function';
    if (canStream && 'srcObject' in videoEl) {
      try {
        if (!videoEl.srcObject) {
          videoEl.srcObject = canvasEl.captureStream(30);
        }
        var p = state.videoPlaying ? videoEl.play() : null;
        if (p && p.then) {
          p.then(function () {
            videoEl.hidden = false;
          }).catch(function () {
            videoEl.hidden = true;
          });
          return;
        }
        if (!state.videoPlaying) {
          videoEl.hidden = false;
          return;
        }
      } catch (e) {}
    }
    videoEl.hidden = true;
  }

  function stepVideoAnimation() {
    var activeVid = (DATA.galleryVideos || []).filter(function (v) { return v.id === state.activeVideoId; })[0];
    if (activeVid && state.videoPlaying) {
      var elapsed = (Date.now() - videoStartTime) / 1000;
      var secInt = Math.floor(elapsed);
      if (secInt !== lastTickSecond) {
        lastTickSecond = secInt;
        playMechanicalTick(activeVid.scene);
      }

      if (activeVid.videoSrc) {
        var vidEl = document.getElementById('featuredVideoEl');
        var fillEl = document.getElementById('videoProgressFill');
        if (vidEl && fillEl && vidEl.duration && !isNaN(vidEl.duration)) {
          fillEl.style.width = ((vidEl.currentTime / vidEl.duration) * 100).toFixed(1) + '%';
        }
      } else {
        var mainCanvas = document.getElementById('featuredVideoCanvas');
        if (mainCanvas) {
          var ctx = mainCanvas.getContext('2d');
          if (ctx) renderHorologyScene(ctx, mainCanvas.width, mainCanvas.height, activeVid, elapsed);
        }

        if (lightboxVideoActive) {
          var lbCanvas = document.getElementById('lightboxVideoCanvas');
          if (lbCanvas) {
            var lbCtx = lbCanvas.getContext('2d');
            if (lbCtx) renderHorologyScene(lbCtx, lbCanvas.width, lbCanvas.height, activeVid, elapsed);
          }
        }
      }
    }
    videoFrameHandle = window.requestAnimationFrame ? window.requestAnimationFrame(stepVideoAnimation) : setTimeout(stepVideoAnimation, 33);
  }

  function updateCinemaMeta() {
    var videos = DATA.galleryVideos || [];
    var activeVid = videos.filter(function (v) { return v.id === state.activeVideoId; })[0] || videos[0];
    if (!activeVid) return;

    var badgeEl = document.getElementById('activeVideoBadge');
    var titleEl = document.getElementById('activeVideoTitle');
    var captionEl = document.getElementById('activeVideoCaption');
    var playBtn = document.getElementById('featuredPlayPauseBtn');
    var vidEl = document.getElementById('featuredVideoEl');
    var canvasEl = document.getElementById('featuredVideoCanvas');

    if (badgeEl) badgeEl.textContent = activeVid.category.toUpperCase() + ' · ' + activeVid.duration;
    if (titleEl) titleEl.textContent = activeVid.title;
    if (captionEl) captionEl.textContent = activeVid.caption;
    if (playBtn) playBtn.textContent = state.videoPlaying ? '❚❚ Pause Reel' : '▶ Play Reel';
    if (vidEl && canvasEl) attachStreamToVideoElement(vidEl, canvasEl, activeVid.poster, activeVid.videoSrc);

    var playlistEl = document.getElementById('galleryVideoGrid');
    if (playlistEl) {
      playlistEl.innerHTML = videos.map(function (v) {
        var activeCls = v.id === activeVid.id ? ' active' : '';
        return (
          '<button type="button" class="video-playlist-card' + activeCls + '" data-video-select="' + v.id + '">' +
            '<div class="video-thumb-wrap">' +
              '<img src="' + v.poster + '" alt="' + v.title + '">' +
              '<span class="thumb-play-dot">▶</span>' +
            '</div>' +
            '<div class="video-playlist-info">' +
              '<span>' + v.category + ' · ' + v.duration + '</span>' +
              '<strong>' + v.title + '</strong>' +
            '</div>' +
          '</button>'
        );
      }).join('');
    }
  }

  function getCombinedGalleryExhibits() {
    var videoItems = (DATA.galleryVideos || []).map(function (v) {
      return {
        id: v.id,
        title: v.title,
        category: v.category,
        mediaType: 'video',
        image: v.poster,
        poster: v.poster,
        videoSrc: v.videoSrc || '',
        duration: v.duration,
        scene: v.scene,
        caption: v.caption
      };
    });
    var imageItems = (DATA.gallery || []).map(function (img) {
      return {
        title: img.title,
        category: img.category,
        mediaType: 'image',
        image: img.image,
        caption: img.caption
      };
    });
    return videoItems.concat(imageItems);
  }

  function renderGallery() {
    var grid = document.getElementById('galleryGrid');
    var badge = document.getElementById('galleryCountBadge');
    if (!grid) return;

    updateCinemaMeta();

    var allExhibits = getCombinedGalleryExhibits();
    var items = allExhibits.filter(function (g) {
      if (state.galleryCat === 'all') return true;
      if (state.galleryCat === 'video' || state.galleryCat === 'image') return g.mediaType === state.galleryCat;
      return g.category === state.galleryCat;
    });

    if (badge) {
      badge.textContent = items.length + (items.length === 1 ? ' Exhibit' : ' Exhibits');
    }

    grid.innerHTML = items.map(function (g) {
      var globalIdx = allExhibits.indexOf(g);
      var isVid = g.mediaType === 'video';
      return (
        '<figure class="gallery-item" data-gallery-idx="' + globalIdx + '" tabindex="0">' +
          '<span class="gallery-media-badge' + (isVid ? ' is-video' : '') + '">' + (isVid ? '▶ VIDEO' : 'IMAGE') + '</span>' +
          (isVid ? '<span class="gallery-play-center" aria-hidden="true">▶</span>' : '') +
          '<img src="' + g.image + '" alt="' + g.title + '" loading="lazy">' +
          '<figcaption class="gallery-overlay">' +
            '<span>' + g.category + (isVid ? ' · ' + g.duration : '') + '</span>' +
            '<h4>' + g.title + '</h4>' +
          '</figcaption>' +
        '</figure>'
      );
    }).join('');
  }

  function initGallery() {
    var tabs = document.getElementById('galleryTabs');
    if (tabs) {
      tabs.addEventListener('click', function (e) {
        var btn = e.target.closest('[data-gallery-cat]');
        if (!btn) return;
        state.galleryCat = btn.getAttribute('data-gallery-cat');
        Array.prototype.forEach.call(tabs.querySelectorAll('.tab-btn'), function (b) {
          b.classList.toggle('active', b === btn);
        });
        renderGallery();
      });
    }

    var grid = document.getElementById('galleryGrid');
    if (grid) {
      grid.addEventListener('click', function (e) {
        var itemEl = e.target.closest('[data-gallery-idx]');
        if (!itemEl) return;
        var idx = parseInt(itemEl.getAttribute('data-gallery-idx'), 10);
        var allExhibits = getCombinedGalleryExhibits();
        if (allExhibits[idx]) openLightboxModal(allExhibits[idx]);
      });
    }

    var playlistEl = document.getElementById('galleryVideoGrid');
    if (playlistEl) {
      playlistEl.addEventListener('click', function (e) {
        var card = e.target.closest('[data-video-select]');
        if (!card) return;
        state.activeVideoId = card.getAttribute('data-video-select');
        state.videoPlaying = true;
        updateCinemaMeta();
      });
    }

    var playPauseBtn = document.getElementById('featuredPlayPauseBtn');
    if (playPauseBtn) {
      playPauseBtn.addEventListener('click', function () {
        state.videoPlaying = !state.videoPlaying;
        var vidEl = document.getElementById('featuredVideoEl');
        if (vidEl && (vidEl.srcObject || vidEl.getAttribute('data-video-src'))) {
          try { state.videoPlaying ? vidEl.play() : vidEl.pause(); } catch (e) {}
        }
        updateCinemaMeta();
      });
    }

    var soundBtn = document.getElementById('toggleAudioChimeBtn');
    if (soundBtn) {
      soundBtn.addEventListener('click', function () {
        state.soundEnabled = !state.soundEnabled;
        soundBtn.textContent = state.soundEnabled ? '♪ Atelier Sound: ON' : '♪ Atelier Sound: OFF';
      });
    }

    var expandBtn = document.getElementById('openActiveVideoLightboxBtn');
    if (expandBtn) {
      expandBtn.addEventListener('click', function () {
        var allExhibits = getCombinedGalleryExhibits();
        var active = allExhibits.filter(function (item) { return item.mediaType === 'video' && item.id === state.activeVideoId; })[0];
        if (active) openLightboxModal(active);
      });
    }

    var spotlight = document.getElementById('gallerySpotlightMosaic');
    if (spotlight) {
      spotlight.addEventListener('click', function (e) {
        var tile = e.target.closest('[data-spotlight-img]');
        if (!tile) return;
        openLightboxModal({
          mediaType: 'image',
          image: tile.getAttribute('data-spotlight-img'),
          title: tile.getAttribute('data-spotlight-title'),
          category: tile.getAttribute('data-spotlight-cat'),
          caption: tile.getAttribute('data-spotlight-desc')
        });
      });
    }

    preloadCinemaSlides();
    if (!videoFrameHandle) {
      stepVideoAnimation();
    }
  }

  /* ------------------------------------------------------------------------
     8. Store Locator (with HTML5 Geolocation Nearest Salon Distance)
     ------------------------------------------------------------------------ */
  function haversineMiles(lat1, lon1, lat2, lon2) {
    var R = 3958.8;
    var dLat = (lat2 - lat1) * Math.PI / 180;
    var dLon = (lon2 - lon1) * Math.PI / 180;
    var a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
  }

  function renderStores() {
    var listEl = document.getElementById('storeList');
    var detailEl = document.getElementById('selectedStoreDetail');
    var pinsGroup = document.getElementById('mapPinsGroup');
    if (!listEl || !detailEl || !pinsGroup) return;

    var q = state.storeSearch.trim().toLowerCase();
    var filtered = DATA.stores.filter(function (s) {
      return !q ||
        s.name.toLowerCase().indexOf(q) !== -1 ||
        s.address.toLowerCase().indexOf(q) !== -1 ||
        s.services.join(' ').toLowerCase().indexOf(q) !== -1;
    });

    if (filtered.length && !filtered.some(function (s) { return s.id === state.selectedStoreId; })) {
      state.selectedStoreId = filtered[0].id;
    }

    listEl.innerHTML = filtered.length ? filtered.map(function (s) {
      var active = s.id === state.selectedStoreId ? ' active' : '';
      var distHTML = state.userCoords
        ? '<span class="store-distance">~' + Math.round(haversineMiles(state.userCoords.lat, state.userCoords.lng, s.lat, s.lng)).toLocaleString() + ' miles from your location</span>'
        : '';
      return (
        '<div class="store-card' + active + '" data-store-id="' + s.id + '">' +
          '<h3>' + s.name + '</h3>' +
          '<p>' + s.address + '</p>' +
          '<p>Tel: ' + s.phone + '</p>' +
          distHTML +
        '</div>'
      );
    }).join('') : '<div class="card-panel"><p>No salons match that query.</p></div>';

    var selected = DATA.stores.filter(function (s) { return s.id === state.selectedStoreId; })[0] || DATA.stores[0];
    detailEl.innerHTML =
      '<h3>' + selected.name + '</h3>' +
      '<p><strong>Address:</strong> ' + selected.address + '</p>' +
      '<p><strong>Phone:</strong> ' + selected.phone + '</p>' +
      '<p><strong>Hours:</strong> ' + selected.hours + '</p>' +
      '<p><strong>Services:</strong> ' + selected.services.join(' · ') + '</p>';

    // Render SVG map pins
    pinsGroup.innerHTML = DATA.stores.map(function (s) {
      var isSel = s.id === selected.id;
      var fill = isSel ? '#f3df9b' : '#d4af37';
      var r = isSel ? 11 : 7;
      var shortLabel = s.name.split('—')[0].trim();
      return (
        '<g class="map-pin" data-store-id="' + s.id + '">' +
          (isSel ? '<circle cx="' + s.mapX + '" cy="' + s.mapY + '" r="19" fill="#d4af37" opacity="0.24"/>' : '') +
          '<circle cx="' + s.mapX + '" cy="' + s.mapY + '" r="' + r + '" fill="' + fill + '" stroke="#0a0d13" stroke-width="2"/>' +
          '<text x="' + s.mapX + '" y="' + (s.mapY - 15) + '" fill="#f4efe6" font-size="11" font-weight="600" text-anchor="middle">' + shortLabel + '</text>' +
        '</g>'
      );
    }).join('');
  }

  function initStoreLocator() {
    var searchEl = document.getElementById('storeSearch');
    var nearestBtn = document.getElementById('findNearestBtn');
    var statusEl = document.getElementById('locatorStatus');

    if (searchEl) {
      searchEl.addEventListener('input', function () {
        state.storeSearch = searchEl.value;
        renderStores();
      });
    }

    document.addEventListener('click', function (e) {
      var storeTarget = e.target.closest('[data-store-id]');
      if (storeTarget) {
        state.selectedStoreId = storeTarget.getAttribute('data-store-id');
        renderStores();
      }
    });

    if (nearestBtn) {
      nearestBtn.addEventListener('click', function () {
        if (!navigator.geolocation) {
          statusEl.textContent = 'Geolocation is not supported by this browser.';
          return;
        }
        statusEl.textContent = 'Calculating nearest salon using HTML5 Geolocation...';
        navigator.geolocation.getCurrentPosition(
          function (pos) {
            state.userCoords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
            var sorted = DATA.stores.slice().sort(function (a, b) {
              return haversineMiles(state.userCoords.lat, state.userCoords.lng, a.lat, a.lng) -
                     haversineMiles(state.userCoords.lat, state.userCoords.lng, b.lat, b.lng);
            });
            state.selectedStoreId = sorted[0].id;
            var dist = Math.round(haversineMiles(state.userCoords.lat, state.userCoords.lng, sorted[0].lat, sorted[0].lng));
            statusEl.textContent = 'Nearest Boutique: ' + sorted[0].name + ' (~' + dist.toLocaleString() + ' miles away).';
            renderStores();
            updateTickerLocationFromCoords(pos.coords.latitude, pos.coords.longitude);
          },
          function () {
            statusEl.textContent = 'Location permission declined. Showing all flagship boutiques below.';
          },
          { timeout: 8000 }
        );
      });
    }
  }

  /* ------------------------------------------------------------------------
     9. Support Forms, Contact Form & FAQ Accordion
     ------------------------------------------------------------------------ */
  function initFormsAndAccordion() {
    var supportForm = document.getElementById('supportForm');
    if (supportForm) {
      supportForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = document.getElementById('supName').value.trim();
        var email = document.getElementById('supEmail').value.trim();
        var brand = document.getElementById('supBrand').value.trim();
        var service = document.getElementById('supService').value;
        var fb = document.getElementById('supportFeedback');

        if (!name || !email || !brand || email.indexOf('@') === -1) {
          fb.className = 'form-feedback error';
          fb.textContent = 'Please provide your full name, valid email address, and watch/clock brand.';
          return;
        }
        var ticketId = 'AWC-' + Math.floor(10000 + Math.random() * 90000);
        fb.className = 'form-feedback success';
        fb.textContent = 'Ticket ' + ticketId + ' confirmed for ' + brand + ' (' + service + '). Our master watchmaker will email ' + email + ' within 1 business day.';
        supportForm.reset();
      });
    }

    var contactForm = document.getElementById('contactForm');
    if (contactForm) {
      contactForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var name = document.getElementById('conName').value.trim();
        var email = document.getElementById('conEmail').value.trim();
        var subject = document.getElementById('conSubject').value.trim();
        var message = document.getElementById('conMessage').value.trim();
        var fb = document.getElementById('contactFeedback');

        if (!name || !email || !subject || !message || email.indexOf('@') === -1) {
          fb.className = 'form-feedback error';
          fb.textContent = 'Please fill in all required concierge inquiry fields.';
          return;
        }
        fb.className = 'form-feedback success';
        fb.textContent = 'Thank you, ' + name + '. Your inquiry ("' + subject + '") has been routed to concierge@albertowatchco.com.';
        contactForm.reset();
      });
    }

    var faq = document.getElementById('supportFaq');
    if (faq) {
      faq.addEventListener('click', function (e) {
        var trigger = e.target.closest('.accordion-trigger');
        if (!trigger) return;
        var item = trigger.parentElement;
        item.classList.toggle('open');
      });
    }
  }

  /* ------------------------------------------------------------------------
     10. Bottom Continuous Scrolling Ticker (Live Date, Time & HTML5 Geolocation)
     ------------------------------------------------------------------------ */
  function getTimezoneCityFallback() {
    try {
      var tz = Intl.DateTimeFormat().resolvedOptions().timeZone || '';
      if (tz && tz.indexOf('/') !== -1) {
        return tz.split('/').pop().replace(/_/g, ' ') + ' (Timezone Region)';
      }
    } catch (e) {}
    return 'New York Flagship Region';
  }

  function updateTickerLocationFromCoords(lat, lng) {
    state.userCoords = { lat: lat, lng: lng };
    var latStr = lat.toFixed(3) + '° ' + (lat >= 0 ? 'N' : 'S');
    var lngStr = Math.abs(lng).toFixed(3) + '° ' + (lng >= 0 ? 'E' : 'W');
    state.locationLabel = 'GPS: ' + latStr + ', ' + lngStr;

    // Attempt lightweight reverse-geocode lookup with safe timeout/fallback
    if (window.fetch) {
      fetch('https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=' + encodeURIComponent(lat) + '&lon=' + encodeURIComponent(lng))
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (data) {
          if (data && data.address) {
            var city = data.address.city || data.address.town || data.address.village || data.address.state;
            var country = data.address.country;
            if (city || country) {
              state.locationLabel = [city, country].filter(Boolean).join(', ') + ' (' + latStr + ', ' + lngStr + ')';
              renderTickerText();
            }
          }
        })
        .catch(function () {
          // Keep coordinate label if offline or blocked
        });
    }
    renderTickerText();
  }

  function requestHtml5Geolocation() {
    state.locationLabel = getTimezoneCityFallback();
    renderTickerText();

    if (!navigator.geolocation) {
      state.locationLabel = getTimezoneCityFallback() + ' · Geolocation Unavailable';
      renderTickerText();
      return;
    }

    navigator.geolocation.getCurrentPosition(
      function (pos) {
        updateTickerLocationFromCoords(pos.coords.latitude, pos.coords.longitude);
      },
      function () {
        state.locationLabel = getTimezoneCityFallback() + ' (Click ⌖ Locate for GPS)';
        renderTickerText();
      },
      { enableHighAccuracy: false, timeout: 7000, maximumAge: 300000 }
    );
  }

  function renderTickerText() {
    var segA = document.getElementById('tickerSegmentA');
    var segB = document.getElementById('tickerSegmentB');
    if (!segA || !segB) return;

    var now = new Date();
    var dateStr = now.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    var timeStr = now.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });

    var msg =
      '✦ ALBERTO WATCH COMPANY  |  ' +
      'DATE: ' + dateStr + '  |  ' +
      'TIME: ' + timeStr + '  |  ' +
      'LOCATION: ' + state.locationLabel + '  |  ' +
      'AUTHORIZED RETAILER: ROLEX · CITIZEN ECO-DRIVE · BULOVA · MICHAEL KORS  |  ' +
      'CONCIERGE: +1 (212) 555-0194';

    segA.textContent = msg;
    segB.textContent = msg;
  }

  function initTicker() {
    requestHtml5Geolocation();
    renderTickerText();
    setInterval(renderTickerText, 1000);

    var btn = document.getElementById('refreshLocationBtn');
    if (btn) {
      btn.addEventListener('click', function () {
        state.locationLabel = 'Detecting GPS location...';
        renderTickerText();
        requestHtml5Geolocation();
      });
    }
  }

  function renderHomeEditorial() {
    var featuredGrid = document.getElementById('homeFeaturedGrid');
    if (featuredGrid) {
      var featured = DATA.products.filter(function (p) { return p.featured; }).slice(0, 9);
      featuredGrid.innerHTML = featured.map(createProductCardHTML).join('');
    }

    var testimonialsGrid = document.getElementById('homeTestimonialsGrid');
    if (testimonialsGrid && DATA.testimonials) {
      testimonialsGrid.innerHTML = DATA.testimonials.map(function (t) {
        return (
          '<blockquote class="testimonial-card">' +
            '<p class="testimonial-quote">“' + t.quote + '”</p>' +
            '<footer class="testimonial-author"><strong>' + t.author + '</strong><span>' + t.location + '</span></footer>' +
          '</blockquote>'
        );
      }).join('');
    }

    var repairBody = document.getElementById('repairRatesBody');
    if (repairBody && DATA.repairRates) {
      repairBody.innerHTML = DATA.repairRates.map(function (r) {
        return (
          '<tr>' +
            '<td><strong>' + r.service + '</strong></td>' +
            '<td>' + r.turnaround + '</td>' +
            '<td>' + r.warranty + '</td>' +
            '<td class="text-right"><strong>' + r.price + '</strong></td>' +
          '</tr>'
        );
      }).join('');
    }

    var timelineEl = document.getElementById('aboutTimelineList');
    if (timelineEl && DATA.timeline) {
      timelineEl.innerHTML = DATA.timeline.map(function (item) {
        return (
          '<div class="timeline-item">' +
            '<span class="timeline-year">' + item.year + '</span>' +
            '<h4>' + item.title + '</h4>' +
            '<p>' + item.detail + '</p>' +
          '</div>'
        );
      }).join('');
    }

    var teamEl = document.getElementById('aboutTeamGrid');
    if (teamEl && DATA.team) {
      teamEl.innerHTML = DATA.team.map(function (member) {
        return (
          '<div class="guide-card">' +
            '<span class="eyebrow">' + member.role + '</span>' +
            '<h4>' + member.name + '</h4>' +
            '<p>' + member.bio + '</p>' +
          '</div>'
        );
      }).join('');
    }
  }

  function toggleContinuousMode(forceOn) {
    state.continuousMode = typeof forceOn === 'boolean' ? forceOn : !state.continuousMode;
    document.body.classList.toggle('continuous-mode', state.continuousMode);
    var btn = document.getElementById('layoutModeBtn');
    var label = document.getElementById('layoutModeLabel');
    if (btn) btn.classList.toggle('active', state.continuousMode);
    if (label) label.textContent = state.continuousMode ? 'ON' : 'OFF';

    if (state.continuousMode) {
      views.forEach(function (v) { v.classList.remove('fading-out'); v.classList.add('active'); });
      renderProducts();
      renderTechnology();
      renderPriceList();
      renderGallery();
      renderStores();
    } else {
      navigateTo(state.currentRoute);
    }
  }

  function initLayoutModeToggle() {
    var btn = document.getElementById('layoutModeBtn');
    var heroBtn = document.getElementById('enableLongPageHeroBtn');
    if (btn) {
      btn.addEventListener('click', function () {
        toggleContinuousMode();
      });
    }
    if (heroBtn) {
      heroBtn.addEventListener('click', function () {
        toggleContinuousMode(true);
        var prodEl = document.getElementById('view-products');
        if (prodEl && prodEl.scrollIntoView) {
          try { prodEl.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { prodEl.scrollIntoView(true); }
        }
      });
    }
  }

  /* ------------------------------------------------------------------------
     Bootstrap SPA
     ------------------------------------------------------------------------ */
  function init() {
    var yearEl = document.getElementById('footerYear');
    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    initVisitorCounter();
    initNavigation();
    initProductFilters();
    initTechnology();
    initPriceList();
    initGallery();
    initStoreLocator();
    initFormsAndAccordion();
    initModals();
    initTicker();
    initLayoutModeToggle();

    // Render initial datasets
    renderHomeEditorial();
    renderProducts();
    renderTechnology();
    renderPriceList();
    renderGallery();
    renderStores();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
