// =============================================================================
// spoonacular.js — ES module for Spoonacular API integration
// =============================================================================
import {
    openRecipeView,
    normalizeSpoonacularRecipe,
    showRecipeModalLoading,
    showRecipeModalError
} from './recipe-modal.js';

// --- 1. Constants ---

const API_KEY = 'bda44531c6624863b3587ccfbcf3c093';
const BASE_URL = 'https://api.spoonacular.com';
const CUISINES = ['japanese', 'indian', 'mexican'];

// --- 2. sessionStorage Helpers ---

/**
 * Read a cached value from sessionStorage.
 * Returns the parsed value or null on cache miss or JSON parse error.
 */
function readCache(key) {
    try {
        const raw = sessionStorage.getItem(key);
        if (raw === null) return null;
        return JSON.parse(raw);
    } catch (e) {
        return null;
    }
}

/**
 * Write a value to sessionStorage as a JSON string.
 */
function writeCache(key, value) {
    try {
        sessionStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
        // Silently fail if storage is unavailable (e.g. private mode quota)
        console.warn('spoonacular: writeCache failed for key', key, e);
    }
}

// --- 3. API Layer ---

/**
 * Call GET /recipes/complexSearch with the given params plus apiKey.
 * Returns the results array or throws on non-2xx.
 */
async function fetchComplexSearch(params) {
    const url = new URL(`${BASE_URL}/recipes/complexSearch`);
    Object.entries(params).forEach(([k, v]) => {
        if (v !== undefined && v !== null && v !== '') {
            url.searchParams.set(k, v);
        }
    });
    url.searchParams.set('apiKey', API_KEY);

    const response = await fetch(url.toString());
    if (!response.ok) {
        const err = new Error(`Spoonacular complexSearch failed: ${response.status} ${response.statusText}`);
        err.status = response.status;
        throw err;
    }
    const data = await response.json();
    const results = data.results || [];
    // Upgrade thumbnail size from 312x231 to 636x393 for higher quality
    return results.map(r => ({
        ...r,
        image: r.image ? r.image.replace('-312x231.', '-636x393.') : r.image
    }));
}

/**
 * Cached Spoonacular complexSearch helper for use by search & filters.
 */
export async function searchSpoonacular(params) {
    const normalized = Object.keys(params)
        .filter(k => params[k] !== undefined && params[k] !== null && params[k] !== '')
        .sort()
        .map(k => `${k}=${params[k]}`)
        .join('&');
    const cacheKey = `spoon_search_${normalized}`;
    const cached = readCache(cacheKey);
    if (cached) return cached;

    const results = await fetchComplexSearch(params);
    if (results.length > 0) {
        writeCache(cacheKey, results);
    }
    return results;
}

/**
 * Call GET /recipes/{id}/information?includeNutrition=true&apiKey=...
 * Returns the full recipe object or throws on non-2xx.
 */
async function fetchRecipeDetail(id) {
    const url = `${BASE_URL}/recipes/${id}/information?includeNutrition=true&apiKey=${API_KEY}`;
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`Spoonacular recipe detail failed: ${response.status} ${response.statusText}`);
    }
    return response.json();
}

// --- 4. Card Factory ---

/**
 * Create a .meal-card DOM element for a Spoonacular recipe.
 * Accepts { id, title, image }.
 */
export function createSpoonacularCard(recipe) {
    const { id, title, image } = recipe;
    const card = document.createElement('div');
    card.className = 'meal-card';
    card.dataset.spoonacularId = String(id);
    card.dataset.source = 'spoonacular';

    card.innerHTML = `
        <img src="${image}" alt="${title}" class="meal-card-background" loading="lazy">
        <div class="meal-card-overlay">
            <div class="meal-card-info">
                <h3 class="meal-card-title">${title}</h3>
                <span class="meal-card-cta">View Recipe</span>
            </div>
        </div>
    `;

    card.addEventListener('click', () => openSpoonacularDetail(id));
    return card;
}

// --- 5. Slider Renderers ---

/**
 * Populate a cuisine slider with infinite-scroll duplication.
 * Mirrors displayInfiniteSlider() in app.js.
 * Total card count = 2 * results.length.
 */
function populateCuisineSlider(results, container) {
    container.innerHTML = '';
    container.classList.remove('loaded');

    const fragment = document.createDocumentFragment();
    results.forEach(recipe => {
        fragment.appendChild(createSpoonacularCard(recipe));
    });

    // Append clone (second set), then prepend original (first set)
    container.appendChild(fragment.cloneNode(true));
    container.prepend(fragment);

    setTimeout(() => {
        container.classList.add('loaded');
    }, 100);
}

/**
 * Populate the search results slider — single pass, no duplication.
 */
export function populateResultsSlider(results, container) {
    container.innerHTML = '';
    container.classList.remove('loaded');
    results.forEach(recipe => {
        container.appendChild(createSpoonacularCard(recipe));
    });
    setTimeout(() => {
        container.classList.add('loaded');
    }, 100);
}

// --- 6. Modal Renderer ---

function renderSpoonacularModal(recipe) {
    openRecipeView(normalizeSpoonacularRecipe(recipe));
}

// --- 7. Detail fetch with sessionStorage caching ---

/**
 * Open a Spoonacular recipe detail modal.
 * Checks sessionStorage cache first; falls back to API fetch.
 */
async function openSpoonacularDetail(id) {
    const cacheKey = `spoon_detail_${id}`;
    const cached = readCache(cacheKey);

    if (cached) {
        renderSpoonacularModal(cached);
        return;
    }

    showRecipeModalLoading('Loading recipe details...');

    try {
        const recipe = await fetchRecipeDetail(id);
        writeCache(cacheKey, recipe);
        renderSpoonacularModal(recipe);
    } catch (e) {
        console.error('Spoonacular detail fetch error:', e);
        showRecipeModalError('Failed to load recipe details. Please try again.');
    }
}

// --- 8. DOMContentLoaded Initialization ---

document.addEventListener('DOMContentLoaded', () => {
    // Load cuisine sliders concurrently
    const cuisineLoaders = CUISINES.map(cuisine => {
        const cacheKey = `spoon_cuisine_${cuisine}`;
        const slider = document.getElementById(`${cuisine}-slider`);

        const cached = readCache(cacheKey);
        if (cached) {
            // Warm cache — populate immediately
            populateCuisineSlider(cached, slider);
            return Promise.resolve();
        }

        // Cold cache — fetch, cache, populate
        return fetchComplexSearch({ cuisine, number: 15 })
            .then(results => {
                writeCache(cacheKey, results);
                populateCuisineSlider(results, slider);
            })
            .catch(err => {
                console.error(`Spoonacular: failed to load ${cuisine} cuisine`, err);
                if (slider) {
                    slider.innerHTML = '<p class="error-message">Failed to load recipes. Please refresh.</p>';
                    slider.classList.add('loaded');
                }
            });
    });

    // Use Promise.allSettled so one failure doesn't block the others
    Promise.allSettled(cuisineLoaders);

    // Listen for unified search results requesting a Spoonacular detail modal
    document.addEventListener('openSpoonacularRecipe', (e) => {
        openSpoonacularDetail(e.detail.id);
    });
});
