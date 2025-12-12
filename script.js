document.getElementById("scroll-btn").onclick = () => {
  document.getElementById("PassionProject").scrollIntoView({ behavior: "smooth" });
};

const artRow = document.getElementById("art-row");

function createArtCard({ title, image, desc, full, artist, museum }) {
  const card = document.createElement("div");
  card.className = "art-card";

  const img = new Image();
  img.src = image;
  img.onload = () => (img.style.opacity = "1");

  card.innerHTML = `<div class='art-title'>${title}</div>`;
  card.appendChild(img);

  const d = document.createElement("div");
  d.className = "art-desc";
  d.innerHTML = desc;
  card.appendChild(d);

  card.onclick = () => openPopup(title, image, full || desc);
  artRow.appendChild(card);
}

function openPopup(title, image, fullDesc) {
  document.getElementById("popup-title").textContent = title;
  document.getElementById("popup-img").src = image;
  document.getElementById("popup-details").innerHTML = fullDesc;
  document.getElementById("popup-bg").style.display = "flex";
}
document.getElementById("close-popup").onclick = () => {
  document.getElementById("popup-bg").style.display = "none";
};
document.getElementById("popup-bg").onclick = (e) => {
  if (e.target.id === "popup-bg") {
    document.getElementById("popup-bg").style.display = "none";
  }
};



const allArtworks = [];

const _originalCreateCard = createArtCard;
function createArtCardWithMetadata(data) {
  allArtworks.push({ 
    ...data,
    titleLower: (data.title || "").toLowerCase(),
    artistLower: (data.artist || "").toLowerCase()
  });
  _originalCreateCard(data);
}

createArtCard = createArtCardWithMetadata;

async function loadFromAIC() {
  try {
    const res = await fetch("https://api.artic.edu/api/v1/artworks?limit=100&fields=id,title,image_id,artist_display,date_display");
    const json = await res.json();

    json.data.forEach(a => {
      if (!a.image_id) return;

      const img = `https://www.artic.edu/iiif/2/${a.image_id}/full/400,/0/default.jpg`;

      createArtCard({
        title: a.title,
        image: img,
        desc: a.artist_display || "",
        full: `${a.artist_display}<br><br>${a.date_display || ""}`,
        artist: a.artist_display || "",
        museum: "aic"
      });
    });
  } catch (e) {
    console.warn("AIC load failed", e);
  }
}

async function loadFromMet() {
  try {
    const search = await fetch("https://collectionapi.metmuseum.org/public/collection/v1/search?hasImages=true&q=painting");
    const ids = await search.json();
    const first100 = (ids.objectIDs || []).slice(0, 100);

    for (let id of first100) {
      try {
        const res = await fetch(`https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`);
        const art = await res.json();

        if (!art.primaryImageSmall) continue;

        createArtCard({
          title: art.title,
          image: art.primaryImageSmall,
          desc: art.artistDisplayName || "",
          full: `${art.artistDisplayName}<br><br>${art.objectDate || ""}<br><br>${art.medium || ""}`,
          artist: art.artistDisplayName || "",
          museum: "met"
        });
      } catch (err) {
      }
    }
  } catch (e) {
    console.warn("MET load failed", e);
  }
}

async function loadFromCMA() {
  try {
    const res = await fetch("https://openaccess-api.clevelandart.org/api/artworks/?limit=100&has_image=1");
    const json = await res.json();

    console.info('CMA: full response', json);
    const items = Array.isArray(json.data) ? json.data : [];
    console.info(`CMA: received ${items.length} items`);

    items.forEach((a, idx) => {
      const maybeImage = (
        a?.images?.web?.url ||
        (Array.isArray(a?.images) && a.images[0]?.web?.url) ||
        (Array.isArray(a?.images) && a.images[0]?.baseimageurl) ||
        a?.images?.[0]?.baseimageurl ||
        a?.baseImageUrl ||
        a?.image_url ||
        a?.primary_image ||
        a?.primaryimageurl
      );

      if (!maybeImage) {
        console.debug(`CMA: item ${idx} skipped — no image found`, { id: a?.id, title: a?.title, raw: a });
        return;
      }

      const imageUrl = maybeImage.startsWith('http://')
        ? maybeImage.replace(/^http:\/\//i, 'https://')
        : maybeImage;

      if (!/^https?:\/\/.+\.(jpe?g|png|gif|webp|bmp)/i.test(imageUrl)) {
        console.debug(`CMA: item ${idx} image looks odd (non-file extension), still trying`, imageUrl);
      }

      const artistDesc = a.creators?.[0]?.description || a.creators?.[0]?.name || a?.artist || "";
      createArtCard({
        title: a.title || `Untitled (${a.id || idx})`,
        image: imageUrl,
        desc: artistDesc,
        full: `${artistDesc}<br><br>${a.creation_date || a.date || ""}<br><br>${a.technique || ""}`,
        artist: artistDesc,
        museum: "cma"
      });
    });

  } catch (err) {
    console.error("CMA load failed:", err);
  }
}

async function loadAll() {
  await loadFromAIC();
  await loadFromMet();
  await loadFromCMA();
}
loadAll();

function applyAllFilters() {
  const titleQuery = document.getElementById("title-search").value.toLowerCase().trim();
  const artistQuery = document.getElementById("artist-search").value.toLowerCase().trim();
  const museumFilter = document.getElementById("museum-filter").value;

  const cards = document.querySelectorAll(".art-card");

  cards.forEach((card, i) => {
    const art = allArtworks[i];
    if (!art) {
      card.style.display = "";
      return;
    }

    let showCard = true;

    if (titleQuery && !art.titleLower.includes(titleQuery)) {
      showCard = false;
    }

    if (artistQuery && !art.artistLower.includes(artistQuery)) {
      showCard = false;
    }

    if (museumFilter !== "all" && art.museum !== museumFilter) {
      showCard = false;
    }

    card.style.display = showCard ? "" : "none";
  });
}

function clearAllFilters() {
  document.getElementById("title-search").value = "";
  document.getElementById("artist-search").value = "";
  document.getElementById("museum-filter").value = "all";
  
  document.querySelectorAll(".art-card").forEach(card => {
    card.style.display = "";
  });
}

document.getElementById("apply-filters").onclick = applyAllFilters;
document.getElementById("clear-filters").onclick = clearAllFilters;

['title-search', 'artist-search'].forEach(id => {
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        applyAllFilters();
      }
    });
  }
});