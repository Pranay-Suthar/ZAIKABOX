// cocktail.js — Cocktail Gallery module
// Registers a single DOMContentLoaded listener that bootstraps the cocktail section.
import { openRecipeView, normalizeCocktailRecipe } from './recipe-modal.js';

const sliderIntervals = new Map();

// --- Task 1.1: Data layer ---

async function fetchCocktails() {
    const ENDPOINT = 'https://www.thecocktaildb.com/api/json/v1/1/random.php';
    const promises = Array.from({ length: 15 }, () =>
        fetch(ENDPOINT)
            .then(res => res.json())
            .then(data => data.drinks?.[0] ?? null)
            .catch(() => null)   // individual failures yield null, never reject
    );
    const results = await Promise.all(promises);

    // Deduplicate by idDrink; nulls are discarded
    const seen = new Set();
    const unique = [];
    for (const drink of results) {
        if (drink && !seen.has(drink.idDrink)) {
            seen.add(drink.idDrink);
            unique.push(drink);
            if (unique.length === 15) break;
        }
    }
    return unique;
}

// --- Task 1.1: Skeleton loader ---

function showSkeletonLoader(container, count = 6) {
    container.innerHTML = '';
    container.classList.remove('loaded');
    const wrapper = document.createElement('div');
    wrapper.className = 'skeleton-container';
    for (let i = 0; i < count; i++) {
        const card = document.createElement('div');
        card.className = 'skeleton-card';
        wrapper.appendChild(card);
    }
    container.appendChild(wrapper);
    container.style.opacity = '1';
}

// --- Task 2.1: Card component ---

function createCocktailCard(drink) {
    const card = document.createElement('div');
    card.className = 'meal-card';

    const isAlcoholic = drink.strAlcoholic === 'Alcoholic';
    const tagClass = isAlcoholic ? 'cocktail-tag--alcoholic' : 'cocktail-tag--other';
    const tagLabel = drink.strAlcoholic || 'Unknown';

    card.innerHTML = `
        <img src="${drink.strDrinkThumb}" alt="${drink.strDrink}"
             class="meal-card-background" loading="lazy">
        <div class="meal-card-overlay">
            <div class="meal-card-info">
                <span class="cocktail-tag ${tagClass}">${tagLabel}</span>
                <h3 class="meal-card-title">${drink.strDrink}</h3>
                <span class="meal-card-glass">${drink.strGlass ?? ''}</span>
            </div>
        </div>
    `;

    card.addEventListener('click', () => openCocktailModal(drink));
    return card;
}

// --- Task 4.1: Infinite slider display ---

function displayCocktailSlider(drinks, container) {
    container.innerHTML = '';
    container.classList.remove('loaded');

    const fragment = document.createDocumentFragment();
    drinks.forEach(d => fragment.appendChild(createCocktailCard(d)));

    container.appendChild(fragment.cloneNode(true));
    container.prepend(fragment);

    setTimeout(() => container.classList.add('loaded'), 100);
}

// --- Task 4.3: Slider animation ---

function startSliderAnimation(slider) {
    stopSliderAnimation(slider);
    const id = setInterval(() => {
        if (slider.scrollLeft >= slider.scrollWidth / 2) {
            slider.scrollLeft = 0;
        } else {
            slider.scrollLeft += 1;
        }
    }, 30);
    sliderIntervals.set(slider, id);
}

function stopSliderAnimation(slider) {
    if (sliderIntervals.has(slider)) {
        clearInterval(sliderIntervals.get(slider));
        sliderIntervals.delete(slider);
    }
}

// --- Task 5.1: Modal open/close ---

function openCocktailModal(drink) {
    openRecipeView(normalizeCocktailRecipe(drink));
}

// --- Task 6.1: Bootstrap ---

document.addEventListener('DOMContentLoaded', async () => {
    const slider = document.getElementById('cocktail-slider');

    if (!slider) return; // Guard: cocktail section not present

    // Show skeleton while fetching
    showSkeletonLoader(slider);

    const drinks = await fetchCocktails();

    if (drinks.length > 0) {
        displayCocktailSlider(drinks, slider);
        // Brief delay matches app.js pattern
        setTimeout(() => startSliderAnimation(slider), 600);
    } else {
        slider.innerHTML = '<p class="error-message">Could not load cocktails. Please try again.</p>';
        slider.style.opacity = '1';
    }

    // Hover pause/resume
    slider.addEventListener('mouseenter', () => stopSliderAnimation(slider));
    slider.addEventListener('mouseleave', () => startSliderAnimation(slider));
});
