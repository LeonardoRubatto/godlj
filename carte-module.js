(() => {
  "use strict";

  const mapWidth = 420;
  const mapHeight = 380;
  const targetSize = 44;
  const coordinationEmail = "coordination@meridiofrance.org";
  const parisRegion = new Set(["paris", "creteil", "fontainebleau", "nanterre", "saclay"]);
  const eventPast = document.documentElement.dataset.eventPast === "true";

  // Source éditoriale commune à l’accueil et à la page Carte.
  // Pour confirmer une retransmission, renseigner `venue` et, si fourni, `schedule`.
  // Les coordonnées de repère désignent la ville, jamais une adresse précise.
  const cities = [
    { id: "paris", name: "Paris", lng: 2.3877, lat: 48.8956, main: true, venue: "Amphithéâtre Gaston Berger · Cité des sciences et de l’industrie", schedule: "Vendredi 15 janvier 2027 · Débat à 19 h" },
    { id: "aix", name: "Aix-en-Provence", lng: 5.4481, lat: 43.5297 },
    { id: "angers", name: "Angers", lng: -0.5632, lat: 47.4784, verify: true },
    { id: "bordeaux", name: "Bordeaux", lng: -0.5792, lat: 44.8378 },
    { id: "creteil", name: "Créteil", lng: 2.4556, lat: 48.7904 },
    { id: "fontainebleau", name: "Fontainebleau", lng: 2.7016, lat: 48.4047 },
    { id: "grenoble", name: "Grenoble", lng: 5.7245, lat: 45.1885 },
    { id: "lille", name: "Lille", lng: 3.0573, lat: 50.6292 },
    { id: "lyon", name: "Lyon", lng: 4.8357, lat: 45.7640 },
    { id: "montpellier", name: "Montpellier", lng: 3.8767, lat: 43.6119 },
    { id: "nancy", name: "Nancy", lng: 6.1844, lat: 48.6921 },
    { id: "nanterre", name: "Nanterre", lng: 2.2067, lat: 48.8924 },
    { id: "nantes", name: "Nantes", lng: -1.5536, lat: 47.2184 },
    { id: "poitiers", name: "Poitiers", lng: 0.3404, lat: 46.5802 },
    { id: "reims", name: "Reims", lng: 4.0317, lat: 49.2583 },
    { id: "rennes", name: "Rennes", lng: -1.6778, lat: 48.1173 },
    { id: "rouen", name: "Rouen", lng: 1.0993, lat: 49.4432 },
    { id: "saclay", name: "Saclay", lng: 2.1695, lat: 48.7309 },
    { id: "saint-etienne", name: "Saint-Étienne", lng: 4.3872, lat: 45.4397 },
    { id: "toulouse", name: "Toulouse", lng: 1.4442, lat: 43.6045 },
    { id: "tours", name: "Tours", lng: 0.6848, lat: 47.3941 },
  ];

  function cityStatus(city) {
    if (city.main) return "Débat à Paris";
    if (city.verify) return eventPast ? "Ville non confirmée" : "Ville à confirmer";
    if (eventPast) return city.venue ? "Lieu publié" : "Lieu non renseigné";
    if (city.venue) return "Lieu annoncé";
    return "Lieu à préciser";
  }

  function searchKey(value) {
    return value.normalize("NFD").replace(/\p{M}/gu, "")
      .toLowerCase().replace(/[-’']/g, " ").trim();
  }

  function markerGroups(visibleCities) {
    const regionCities = visibleCities.filter(city => parisRegion.has(city.id));
    const pins = visibleCities.filter(city => !parisRegion.has(city.id) || regionCities.length === 1)
      .map(city => ({ ...city, members: [city] }));

    if (regionCities.length > 1) {
      pins.splice(0, 0, {
        ...cities[0],
        id: "ile-de-france",
        name: "Île-de-France",
        members: regionCities,
        main: regionCities.some(city => city.main),
      });
    }

    return pins;
  }

  function drawBubble({ bubble, button, big, homeX, homeY, x, y }) {
    const rx = big ? 18 : 8.5, ry = big ? 15.5 : 7.5;
    const dx = homeX - x, dy = homeY - y, angle = Math.atan2(dy / ry, dx / rx);
    const at = turn => [Math.cos(angle + turn) * rx, Math.sin(angle + turn) * ry].map(n => n.toFixed(1));
    const a = at(-.62), b = at(.62), mid = [dx * .5, dy * .5].map(n => n.toFixed(1)), tip = [dx, dy].map(n => n.toFixed(1));
    bubble.firstElementChild.setAttribute("d", `M${b} A${rx} ${ry} 0 1 1 ${a} Q${mid} ${tip} Q${mid} ${b}Z`);
    button.style.setProperty("--tip-x", `${tip[0]}px`);
    button.style.setProperty("--tip-y", `${tip[1]}px`);
    // La bulle peut être écartée pour rester cliquable ; ce point reste sur la ville.
    const anchor = bubble.lastElementChild;
    anchor.setAttribute("cx", tip[0]);
    anchor.setAttribute("cy", tip[1]);
  }

  function placeMarkers(markers, width, height) {
    if (!width || !height) return;
    const points = markers.map(marker => {
      const homeX = ((marker.pin.lng + 5.25) * 25 + 12) / mapWidth * width;
      const homeY = ((51.7 - marker.pin.lat) * 33 + 12) / mapHeight * height;
      const big = marker.pin.members.length > 1 || marker.pin.main;
      return { ...marker, homeX, homeY, big, x: homeX + (big ? 12 : 6), y: homeY - (big ? 25 : 14) };
    });

    // Keep 44px targets apart on narrow displays. The bubble may move, but the
    // tip of its tail always touches the city.
    const clearance = targetSize + 2;
    const viewportMargin = targetSize / 2 + 2;
    for (let iteration = 0; iteration < 56; iteration += 1) {
      points.forEach((point, index) => {
        for (const other of points.slice(index + 1)) {
          const dx = other.x - point.x;
          const dy = other.y - point.y;
          const distance = Math.hypot(dx, dy) || 0.001;
          if (distance >= clearance) continue;

          const push = (clearance - distance) * 0.52;
          const x = distance > 0.001 ? dx / distance : 1;
          const y = distance > 0.001 ? dy / distance : 0;
          point.x -= x * push;
          point.y -= y * push;
          other.x += x * push;
          other.y += y * push;
        }
      });

      for (const point of points) {
        // Leave enough room for a readable tail between the bubble and its city.
        const dx = point.x - point.homeX, dy = point.y - point.homeY;
        const reach = Math.hypot(dx, dy) || 1, least = point.big ? 27 : 15;
        if (reach < least) {
          point.x = point.homeX + dx / reach * least;
          point.y = point.homeY + dy / reach * least;
        }
        point.x = Math.min(width - viewportMargin, Math.max(viewportMargin, point.x));
        point.y = Math.min(height - viewportMargin, Math.max(viewportMargin, point.y));
      }
    }

    for (const point of points) {
      point.button.style.left = `${point.x}px`;
      point.button.style.top = `${point.y}px`;
      drawBubble(point);
    }
  }

  function mountMap(root, index) {
    const headingId = `goj-city-search-${index}`;
    root.classList.add("goj-map");
    root.innerHTML = `
      <figure class="goj-map__figure">
        <div class="goj-map__canvas" role="group" aria-label="Carte interactive des villes">
          <img alt="" src="assets/france.svg" width="420" height="380">
          <div class="goj-map__shimmer" aria-hidden="true"></div>
          <div class="goj-map__pins"></div>
        </div>
        <figcaption class="goj-map__caption">
          <span><i class="goj-map__key goj-map__key--main"></i> Débat à Paris</span>
          <span><i class="goj-map__key"></i> Villes recensées · le point situe la ville</span>
          <a href="https://www.naturalearthdata.com/">Fond Natural Earth</a>
        </figcaption>
      </figure>
      <div class="goj-map__explorer">
        <label for="${headingId}">Trouver une ville</label>
        <input id="${headingId}" class="goj-map__search" type="search" placeholder="Paris, Lyon, Lille…" autocomplete="off">
        <div class="goj-map__scope" hidden>
          <span>Île-de-France</span>
          <button type="button">Voir toutes les villes</button>
        </div>
        <p class="goj-map__selection" role="status"></p>
        <section class="goj-map__detail" aria-label="Détails de la ville"></section>
        <details class="goj-map__cities">
          <summary><span class="goj-map__count" role="status"></span></summary>
          <ul class="goj-map__list" aria-label="Villes recensées"></ul>
        </details>
      </div>`;

    const canvas = root.querySelector(".goj-map__canvas");
    const pins = root.querySelector(".goj-map__pins");
    const search = root.querySelector(".goj-map__search");
    const scope = root.querySelector(".goj-map__scope");
    const clearScope = scope.querySelector("button");
    const detail = root.querySelector(".goj-map__detail");
    const selection = root.querySelector(".goj-map__selection");
    const count = root.querySelector(".goj-map__count");
    const cityList = root.querySelector(".goj-map__cities");
    const list = root.querySelector(".goj-map__list");
    let restrictedToRegion = false;
    let selectedId = cities[0].id;
    let markers = [];
    let listButtons = [];

    function updatePlacement() {
      // clientWidth/Height arrondissent au pixel : garder les dimensions décimales du SVG.
      const size = getComputedStyle(canvas);
      placeMarkers(markers, parseFloat(size.width), parseFloat(size.height));
    }

    function showDetails(city, announce = false) {
      detail.replaceChildren();
      detail.hidden = !city;
      if (!city) return;

      const status = document.createElement("p");
      status.className = "goj-map__status";
      status.textContent = cityStatus(city);

      const name = document.createElement("h3");
      name.textContent = city.name;
      const description = document.createElement("p");
      let locationNote = "Le lieu du café-débat reste à préciser.";
      if (city.verify) locationNote = "Cette ville est à confirmer.";
      if (eventPast) locationNote = "Lieu de retransmission non renseigné.";
      description.textContent = city.venue || locationNote;
      detail.append(name, status, description);

      if (city.schedule) {
        const schedule = document.createElement("p");
        schedule.textContent = city.schedule;
        detail.append(schedule);
      }

      if (!city.main) {
        const contact = document.createElement("a");
        contact.href = `mailto:${coordinationEmail}?subject=${encodeURIComponent(`Grand Oral de la Jeunesse – ${city.name}`)}`;
        contact.textContent = "Écrire à Merídio";
        detail.append(contact);
      }

      if (announce) selection.textContent = `${city.name}. ${cityStatus(city)}.`;
    }

    // Téléphone : la fiche est sous la carte ; on l'amène à l'écran quand on touche une ville.
    function montrerFiche() {
      if (!matchMedia("(max-width: 900px)").matches || detail.hidden) return;
      const b = detail.getBoundingClientRect();
      if (b.top > innerHeight - 160 || b.bottom < 70) detail.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }

    function selectCity(city, announce) {
      selectedId = city?.id;
      showDetails(city, announce);
      for (const { pin, button } of markers) {
        const active = pin.members.some(member => member.id === selectedId);
        button.setAttribute("aria-pressed", String(active));
      }
      for (const { city: listedCity, button } of listButtons) {
        button.setAttribute("aria-pressed", String(listedCity.id === selectedId));
      }
    }

    function render() {
      const query = searchKey(search.value);
      const visibleCities = cities.filter(city => {
        const inScope = !restrictedToRegion || parisRegion.has(city.id);
        return inScope && searchKey(city.name).includes(query);
      });
      scope.hidden = !restrictedToRegion;
      count.textContent = visibleCities.length > 0
        ? `${query ? "Résultats" : "Villes recensées"} (${visibleCities.length})`
        : "Aucune ville trouvée";
      pins.replaceChildren();
      list.replaceChildren();

      markers = markerGroups(visibleCities).map(pin => {
        const bubble = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        bubble.setAttribute("class", "goj-map__bubble");
        bubble.setAttribute("aria-hidden", "true");
        bubble.append(document.createElementNS("http://www.w3.org/2000/svg", "path"));
        const anchor = document.createElementNS("http://www.w3.org/2000/svg", "circle");
        anchor.setAttribute("class", "goj-map__anchor");
        anchor.setAttribute("r", "2.5");
        bubble.append(anchor);
        const button = document.createElement("button");
        button.type = "button";
        button.dataset.pin = pin.id;
        button.className = `goj-map__pin${pin.main ? " goj-map__pin--main" : ""}`;
        button.append(bubble);
        const title = pin.members.length > 1
          ? `${pin.name} · ${pin.members.length} villes`
          : `${pin.name} · ${cityStatus(pin)}`;
        button.title = title;
        button.setAttribute("aria-label", title);
        button.dataset.label = pin.name;
        const preview = () => showDetails(pin.members.find(city => city.id === selectedId) || pin.members[0]);
        button.addEventListener("pointerenter", preview);
        button.addEventListener("focus", preview);
        button.addEventListener("pointerleave", () => showDetails(cities.find(city => city.id === selectedId)));
        if (pin.members.length > 1) {
          const markerCount = document.createElement("span");
          markerCount.textContent = pin.members.length;
          markerCount.setAttribute("aria-hidden", "true");
          button.append(markerCount);
        }
        button.addEventListener("click", () => {
          if (pin.members.length > 1 && !restrictedToRegion) {
            restrictedToRegion = true;
            cityList.open = true;
            render();
            pins.querySelector('[data-pin="ile-de-france"]')?.focus({ preventScroll: true });
          }
          selectCity(pin.members.find(city => city.id === selectedId) || pin.members[0], true);
          montrerFiche();
        });
        pins.append(button);
        return { pin, button, bubble };
      });

      listButtons = visibleCities.map(city => {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        const name = document.createElement("span");
        name.textContent = city.name;
        const status = document.createElement("small");
        status.textContent = cityStatus(city);
        button.append(name, status);
        button.addEventListener("click", () => { selectCity(city, true); montrerFiche(); });
        item.append(button);
        list.append(item);
        return { city, button };
      });

      selectCity(visibleCities.find(city => city.id === selectedId) || visibleCities[0]);
      updatePlacement();
    }

    search.addEventListener("input", () => {
      restrictedToRegion = false;
      cityList.open = search.value.trim().length > 0;
      selection.textContent = "";
      render();
    });
    clearScope.addEventListener("click", () => {
      restrictedToRegion = false;
      search.value = "";
      cityList.open = false;
      render();
      search.focus();
    });
    new ResizeObserver(updatePlacement).observe(canvas);
    const pointerMotion = matchMedia("(prefers-reduced-motion: no-preference) and (hover: hover)");
    canvas.addEventListener("pointermove", event => {
      if (!pointerMotion.matches) return;
      const box = canvas.getBoundingClientRect();
      canvas.style.setProperty("--pointer-x", `${event.clientX - box.left}px`);
      canvas.style.setProperty("--pointer-y", `${event.clientY - box.top}px`);
      canvas.dataset.hover = "";
    });
    canvas.addEventListener("pointerleave", () => delete canvas.dataset.hover);
    render();
  }

  document.querySelectorAll("[data-map]").forEach(mountMap);
})();
