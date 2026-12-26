import { bookmarkManager } from './bookmarks.js';
import { authGuard } from './auth-guard.js';
import { adminAuth } from './admin-auth.js';
import { dietaryPreference } from './dietary-preference.js';
import { openRecipeView, normalizeMealDBRecipe } from './recipe-modal.js';
import { searchSpoonacular, createSpoonacularCard } from './spoonacular.js';
// Uncomment the line below for Firebase debugging
// import { testFirebaseConnection } from './firebase-test.js';
// import './debug-bookmarks.js';

document.addEventListener('DOMContentLoaded', () => {
    // --- DOM Elements ---
    const allSliders = document.querySelectorAll('.meal-slider-container');
    const sliderContainer = document.getElementById('random-slider');
    const toastLoader = document.getElementById('toast-loader');
    const searchTypeSelect = document.getElementById('search-type');
    const searchValueSelect = document.getElementById('search-value');
    const searchValueContainer = document.getElementById('filter-value-container');
    const randomMealBtn = document.getElementById('single-random-meal');

    // New sections
    const seasonalSlider = document.getElementById('seasonal-slider');
    const seasonalTitle = document.getElementById('seasonal-title');
    const trendingSlider = document.getElementById('trending-slider');

    // Pantry Elements
    const pantrySearchBtn = document.getElementById('pantry-search-btn');
    const pantryModal = document.getElementById('pantry-modal');
    const closePantryModalBtn = document.getElementById('close-pantry-modal');
    const pantryIngredientInput = document.getElementById('pantry-ingredient-input');
    const addIngredientBtn = document.getElementById('add-ingredient-btn');
    const pantryTagsContainer = document.getElementById('pantry-tags');
    const searchPantryBtn = document.getElementById('search-pantry-btn');

    // --- NEW: Results Containers ---
    const pantryResultsContainer = document.getElementById('pantry-results-container');
    const pantryResultsSlider = document.getElementById('pantry-results-slider');
    const manualSearchContainer = document.getElementById('manual-search-container');
    const manualSearchSlider = document.getElementById('manual-search-slider');
    const randomMealContainer = document.getElementById('random-meal-container');
    const randomMealContent = document.querySelector('.random-meal-content');
    const profileBtn = document.getElementById('profile-btn');
    const unifiedSearchInput = document.getElementById('unified-search-input');
    const unifiedSearchBtn = document.getElementById('unified-search-btn');
    const unifiedSearchClear = document.getElementById('unified-search-clear');
    const searchResultsTitle = document.getElementById('search-results-title');
    const searchResultsCount = document.getElementById('search-results-count');
    const clearSearchBtn = document.getElementById('clear-search-btn');
    const pantryResultsTitle = document.getElementById('pantry-results-title');
    const pantryResultsCount = document.getElementById('pantry-results-count');
    const clearPantryResultsBtn = document.getElementById('clear-pantry-results-btn');
    const scrollTopBtn = document.getElementById('scroll-top-btn');


    // --- State ---
    const API_BASE_URL = 'https://www.themealdb.com/api/json/v1/1/';
    let sliderIntervals = new Map();
    let pantryIngredients = [];

    // --- Core Functions ---

    const toggleLoader = (show) => {
        toastLoader.classList.toggle('show', show);
    };

    // Seasonal content functions
    const getCurrentSeason = () => {
        const month = new Date().getMonth();
        if (month >= 2 && month <= 4) return 'spring';
        if (month >= 5 && month <= 7) return 'summer';
        if (month >= 8 && month <= 10) return 'autumn';
        return 'winter';
    };

    const getSeasonalData = (season) => {
        const seasonalContent = {
            spring: {
                title: '🌸 Spring Fresh',
                categories: ['Vegetarian', 'Seafood'],
                emoji: '🌱',
                className: 'season-spring'
            },
            summer: {
                title: '☀️ Summer Delights',
                categories: ['Seafood', 'Vegetarian'],
                emoji: '🏖️',
                className: 'season-summer'
            },
            autumn: {
                title: '🍂 Autumn Favorites',
                categories: ['Beef', 'Pork'],
                emoji: '🎃',
                className: 'season-autumn'
            },
            winter: {
                title: '❄️ Winter Warmers',
                categories: ['Beef', 'Chicken'],
                emoji: '🔥',
                className: 'season-winter'
            }
        };
        return seasonalContent[season];
    };

    const loadSeasonalContent = async () => {
        const season = getCurrentSeason();
        const seasonData = getSeasonalData(season);

        // Update title and styling
        seasonalTitle.textContent = seasonData.title;
        const seasonalSection = document.querySelector('.seasonal-section');
        seasonalSection.className = `category-showcase seasonal-section ${seasonData.className}`;

        showSkeletonLoader(seasonalSlider);

        try {
            // Get recipes from seasonal categories
            const categoryPromises = seasonData.categories.map(category =>
                fetch(`${API_BASE_URL}filter.php?c=${category}`).then(res => res.json())
            );

            const results = await Promise.all(categoryPromises);
            const allMeals = results.flatMap(result => result.meals || []);

            if (allMeals.length > 0) {
                const shuffledMeals = shuffleArray(allMeals).slice(0, 15);
                displayInfiniteSlider(shuffledMeals, seasonalSlider);
            }
        } catch (error) {
            console.error('Error loading seasonal content:', error);
            seasonalSlider.classList.add('loaded');
        }
    };

    const loadTrendingContent = async () => {
        showSkeletonLoader(trendingSlider);

        try {
            // Simulate trending by mixing popular categories
            const trendingCategories = ['Chicken', 'Pasta', 'Dessert'];
            const categoryPromises = trendingCategories.map(category =>
                fetch(`${API_BASE_URL}filter.php?c=${category}`).then(res => res.json())
            );

            const results = await Promise.all(categoryPromises);
            const allMeals = results.flatMap(result => result.meals || []);

            if (allMeals.length > 0) {
                // Simulate "trending" by taking random popular recipes
                const trendingMeals = shuffleArray(allMeals).slice(0, 20);
                displayTrendingSlider(trendingMeals, trendingSlider);
            }
        } catch (error) {
            console.error('Error loading trending content:', error);
            trendingSlider.classList.add('loaded');
        }
    };

    // Shuffle array function for randomizing content
    const shuffleArray = (array) => {
        const shuffled = [...array];
        for (let i = shuffled.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
        }
        return shuffled;
    };

    const createSkeletonCard = () => {
        const skeletonCard = document.createElement('div');
        skeletonCard.className = 'skeleton-card';
        return skeletonCard;
    };

    const showSkeletonLoader = (container, count = 6) => {
        container.innerHTML = '';
        container.classList.remove('loaded');

        const skeletonContainer = document.createElement('div');
        skeletonContainer.className = 'skeleton-container';

        for (let i = 0; i < count; i++) {
            skeletonContainer.appendChild(createSkeletonCard());
        }

        container.appendChild(skeletonContainer);
        container.style.opacity = '1'; // Show skeleton immediately
    };

    const startSliderAnimation = (slider) => {
        stopSliderAnimation(slider);
        const intervalId = setInterval(() => {
            if (slider.scrollLeft >= slider.scrollWidth / 2) {
                slider.scrollLeft = 0;
            } else {
                slider.scrollLeft += 1;
            }
        }, 30);
        sliderIntervals.set(slider, intervalId);
    };

    const stopSliderAnimation = (slider) => {
        if (sliderIntervals.has(slider)) {
            clearInterval(sliderIntervals.get(slider));
            sliderIntervals.delete(slider);
        }
    };

    const createMealCard = (meal, isTrending = false) => {
        const mealCard = document.createElement('div');
        mealCard.className = 'meal-card';
        mealCard.dataset.mealId = meal.idMeal;

        const trendingBadge = isTrending ? '<div class="trending-badge">🔥 Trending</div>' : '';

        mealCard.innerHTML = `
            <img src="${meal.strMealThumb}" alt="${meal.strMeal}" class="meal-card-background" loading="lazy">
            ${trendingBadge}
            <button class="bookmark-btn" data-meal-id="${meal.idMeal}" title="Add to bookmarks">
                <i class="fa fa-heart-o"></i>
            </button>
            <div class="meal-card-overlay">
                <div class="meal-card-info">
                    <h3 class="meal-card-title">${meal.strMeal}</h3>
                    <span class="meal-card-cta">View Recipe</span>
                </div>
            </div>
        `;

        // Add click handler for the card (but not the bookmark button)
        mealCard.addEventListener('click', (e) => {
            if (!e.target.closest('.bookmark-btn')) {
                fetchAndShowRecipeDetails(meal.idMeal);
            }
        });

        // Add bookmark button handler
        const bookmarkBtn = mealCard.querySelector('.bookmark-btn');
        bookmarkBtn.addEventListener('click', async (e) => {
            e.stopPropagation();

            // Disable button during operation
            bookmarkBtn.disabled = true;
            const originalHTML = bookmarkBtn.innerHTML;
            bookmarkBtn.innerHTML = '<i class="fa fa-spinner fa-spin"></i>';

            try {
                if (bookmarkManager.isBookmarked(meal.idMeal)) {
                    await bookmarkManager.removeBookmark(meal.idMeal);
                } else {
                    await bookmarkManager.addBookmark(meal.idMeal, meal);
                }
            } catch (error) {
                console.error('Bookmark operation failed:', error);
            } finally {
                // Re-enable button and restore original state
                bookmarkBtn.disabled = false;
                bookmarkBtn.innerHTML = originalHTML;
                // Update button state
                setTimeout(() => bookmarkManager.updateBookmarkButtons(), 100);
            }
        });

        return mealCard;
    };

    const displayRecipesInSlider = (meals, container) => {
        // Apply dietary filter
        const filteredMeals = dietaryPreference.filterRecipesByPreference(meals);

        // Clear skeleton and prepare for content
        container.innerHTML = '';
        container.classList.remove('loaded');

        filteredMeals.forEach(meal => {
            container.appendChild(createMealCard(meal));
        });

        // Show the container smoothly after content is loaded
        setTimeout(() => {
            container.classList.add('loaded');
        }, 100);
    };

    const displayInfiniteSlider = (meals, container) => {
        // Apply dietary filter
        const filteredMeals = dietaryPreference.filterRecipesByPreference(meals);

        // Clear skeleton and prepare for content
        container.innerHTML = '';
        container.classList.remove('loaded');

        const fragment = document.createDocumentFragment();
        filteredMeals.forEach(meal => {
            fragment.appendChild(createMealCard(meal));
        });

        // Add the content and duplicate it for infinite scroll
        container.appendChild(fragment.cloneNode(true));
        container.prepend(fragment);

        // Show the container smoothly after content is loaded
        setTimeout(() => {
            container.classList.add('loaded');
        }, 100);
    };

    const displayTrendingSlider = (meals, container) => {
        // Clear skeleton and prepare for content
        container.innerHTML = '';
        container.classList.remove('loaded');

        const fragment = document.createDocumentFragment();
        meals.forEach(meal => {
            fragment.appendChild(createMealCard(meal, true)); // true for trending badge
        });

        // Add the content and duplicate it for infinite scroll
        container.appendChild(fragment.cloneNode(true));
        container.prepend(fragment);

        // Show the container smoothly after content is loaded
        setTimeout(() => {
            container.classList.add('loaded');
        }, 100);
    };

    const fetchAndShowRecipeDetails = async (mealId) => {
        toggleLoader(true);
        try {
            const response = await fetch(`${API_BASE_URL}lookup.php?i=${mealId}`);
            const data = await response.json();
            if (data.meals && data.meals[0]) {
                displayRecipeModal(data.meals[0]);
            }
        } catch (error) {
            console.error('Error fetching recipe details:', error);
        } finally {
            toggleLoader(false);
        }
    };

    const displayRecipeModal = (meal) => {
        const recipeData = normalizeMealDBRecipe(meal, {
            isBookmarked: bookmarkManager.isBookmarked(meal.idMeal),
            onToggleBookmark: async () => {
                try {
                    if (bookmarkManager.isBookmarked(meal.idMeal)) {
                        await bookmarkManager.removeBookmark(meal.idMeal);
                    } else {
                        await bookmarkManager.addBookmark(meal.idMeal, meal);
                    }
                } catch (error) {
                    console.error('Bookmark operation failed:', error);
                }
                return bookmarkManager.isBookmarked(meal.idMeal);
            }
        });
        openRecipeView(recipeData);
    };

    const hideAllDynamicSections = () => {
        pantryResultsContainer.classList.add('hidden');
        manualSearchContainer.classList.add('hidden');
        randomMealContainer.classList.add('hidden');
    };

    const escapeHtml = (value) => String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');

    const updateResultsCountPill = (countEl, total) => {
        if (!countEl) return;
        if (total > 0) {
            countEl.textContent = `${total} recipe${total === 1 ? '' : 's'}`;
            countEl.classList.remove('hidden');
        } else {
            countEl.textContent = '';
            countEl.classList.add('hidden');
        }
    };

    const renderEmptySearchState = (slider, queryLabel, quotaNote = '') => {
        const suggestions = ['Pasta', 'Chicken Curry', 'Tacos', 'Paneer', 'Ramen', 'Chocolate Cake'];
        slider.innerHTML = `
            <div class="search-empty-state">
                <div class="search-empty-icon"><i class="fa fa-search"></i></div>
                <h3>No recipes found for "${escapeHtml(queryLabel)}"</h3>
                <p>${quotaNote || 'Try a different dish name, ingredient, or pick a popular search below:'}</p>
                <div class="search-suggestion-chips">
                    ${suggestions.map(s => `<button type="button" class="suggestion-chip" data-term="${s}">${s}</button>`).join('')}
                </div>
            </div>
        `;
        slider.querySelectorAll('.suggestion-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                unifiedSearchInput.value = chip.dataset.term;
                if (unifiedSearchClear) unifiedSearchClear.classList.remove('hidden');
                handleUnifiedSearch();
            });
        });
        slider.classList.add('loaded');
        slider.style.opacity = '1';
    };

    const mapFilterToSpoonacularParams = (type, value) => {
        if (type === 'a') return { cuisine: value, number: 15 };
        if (type === 'i') return { includeIngredients: value, number: 15 };
        if (type === 'c') {
            const lower = value.toLowerCase();
            if (lower === 'vegetarian') return { diet: 'vegetarian', number: 15 };
            if (lower === 'vegan') return { diet: 'vegan', number: 15 };
            if (lower === 'dessert') return { type: 'dessert', number: 15 };
            if (lower === 'breakfast') return { type: 'breakfast', number: 15 };
            if (lower === 'side') return { type: 'side dish', number: 15 };
            if (lower === 'starter') return { type: 'appetizer', number: 15 };
            return { query: value, number: 15 };
        }
        return { query: value, number: 15 };
    };

    const fetchSpoonacularWithPref = async (params, fallbackParams = null) => {
        const queryParams = { ...params };
        const pref = dietaryPreference.userPreference;
        if ((pref === 'vegetarian' || pref === 'vegan') && !queryParams.diet) {
            queryParams.diet = pref;
        }

        let results = await searchSpoonacular(queryParams);
        if (results.length === 0 && fallbackParams) {
            const fbParams = { ...fallbackParams };
            if ((pref === 'vegetarian' || pref === 'vegan') && !fbParams.diet) {
                fbParams.diet = pref;
            }
            results = await searchSpoonacular(fbParams);
        }
        return results;
    };

    const renderCombinedResults = async ({
        queryLabel,
        titleText,
        container,
        slider,
        titleEl,
        countEl,
        mealDbPromise,
        spoonParams,
        spoonFallback = null
    }) => {
        allSliders.forEach(stopSliderAnimation);
        hideAllDynamicSections();
        toggleLoader(true);

        if (titleEl) titleEl.textContent = titleText;
        updateResultsCountPill(countEl, 0);
        showSkeletonLoader(slider, 8);
        container.classList.remove('hidden');
        container.scrollIntoView({ behavior: 'smooth' });

        const [mealOutcome, spoonOutcome] = await Promise.allSettled([
            mealDbPromise,
            fetchSpoonacularWithPref(spoonParams, spoonFallback)
        ]);

        toggleLoader(false);

        const rawMeals = mealOutcome.status === 'fulfilled' && Array.isArray(mealOutcome.value) ? mealOutcome.value : [];
        const filteredMeals = dietaryPreference.filterRecipesByPreference(rawMeals);
        const mealCards = filteredMeals.map(meal => createMealCard(meal));

        const spoonList = spoonOutcome.status === 'fulfilled' && Array.isArray(spoonOutcome.value) ? spoonOutcome.value : [];
        const spoonCards = spoonList.map(recipe => createSpoonacularCard(recipe));

        // Combine results seamlessly into one unified list
        const combinedCards = [];
        const maxLen = Math.max(mealCards.length, spoonCards.length);
        for (let i = 0; i < maxLen; i++) {
            if (i < mealCards.length) combinedCards.push(mealCards[i]);
            if (i < spoonCards.length) combinedCards.push(spoonCards[i]);
        }

        if (combinedCards.length > 0) {
            slider.closest('.slider-viewport')?.classList.remove('is-empty');
            slider.innerHTML = '';
            slider.classList.remove('loaded');
            combinedCards.forEach(card => slider.appendChild(card));
            slider.scrollLeft = 0;
            setTimeout(() => slider.classList.add('loaded'), 80);
            updateResultsCountPill(countEl, combinedCards.length);
        } else {
            slider.closest('.slider-viewport')?.classList.add('is-empty');
            renderEmptySearchState(slider, queryLabel);
        }
    };

    const fetchAndPopulateFilterOptions = async (type) => {
        toggleLoader(true);
        try {
            const response = await fetch(`${API_BASE_URL}list.php?${type}=list`);
            const data = await response.json();
            searchValueSelect.innerHTML = `<option value="">Select a value...</option>`;
            let options;
            if (type === 'c') options = data.meals.map(item => item.strCategory);
            if (type === 'a') options = data.meals.map(item => item.strArea);
            if (type === 'i') options = data.meals.map(item => item.strIngredient);
            options.sort().forEach(optionValue => {
                const option = document.createElement('option');
                option.value = optionValue;
                option.textContent = optionValue;
                searchValueSelect.appendChild(option);
            });
            searchValueContainer.classList.remove('hidden');
        } catch (error) {
            console.error('Error fetching filter options:', error);
        } finally {
            toggleLoader(false);
        }
    };

    // --- Unified Filter Search (MealDB + Spoonacular combined) ---
    const handleSearch = async (type, value) => {
        const spoonParams = mapFilterToSpoonacularParams(type, value);
        const spoonFallback = type === 'a' ? { query: value, number: 15 } : null;

        await renderCombinedResults({
            queryLabel: value,
            titleText: `Results for "${value}" 🔎`,
            container: manualSearchContainer,
            slider: manualSearchSlider,
            titleEl: searchResultsTitle,
            countEl: searchResultsCount,
            mealDbPromise: fetch(`${API_BASE_URL}filter.php?${type}=${encodeURIComponent(value)}`)
                .then(r => r.json())
                .then(data => (data.meals ? shuffleArray(data.meals) : [])),
            spoonParams,
            spoonFallback
        });
    };

    // --- MODIFIED: Random meal now uses the new featured section ---
    const handleRandomMeal = async () => {
        allSliders.forEach(stopSliderAnimation);
        hideAllDynamicSections();
        toggleLoader(true);

        try {
            const response = await fetch(`${API_BASE_URL}random.php`);
            const data = await response.json();
            if (data.meals && data.meals[0]) {
                randomMealContent.innerHTML = ''; // Clear previous
                randomMealContent.appendChild(createMealCard(data.meals[0]));
                randomMealContainer.classList.remove('hidden');
                randomMealContainer.scrollIntoView({ behavior: 'smooth' });
            }
        } catch (error) { console.error('Error fetching random meal:', error); }
        finally { toggleLoader(false); }
    };

    // Pantry Search Functions
    const openPantryModal = () => {
        pantryModal.classList.add('show');
        document.body.style.overflow = 'hidden';
        pantryIngredientInput.focus();
    };

    const closePantryModal = () => {
        pantryModal.classList.remove('show');
        document.body.style.overflow = 'auto';
    };

    const addIngredient = () => {
        const ingredient = pantryIngredientInput.value.trim().toLowerCase();
        if (ingredient && !pantryIngredients.includes(ingredient)) {
            pantryIngredients.push(ingredient);
            renderPantryTags();
            pantryIngredientInput.value = '';
            pantryIngredientInput.focus();
        }
    };

    const removeIngredient = (ingredient) => {
        pantryIngredients = pantryIngredients.filter(item => item !== ingredient);
        renderPantryTags();
    };

    const renderPantryTags = () => {
        pantryTagsContainer.innerHTML = '';
        pantryIngredients.forEach(ingredient => {
            const tag = document.createElement('div');
            tag.className = 'ingredient-tag';
            tag.innerHTML = `<span>${ingredient}</span><button type="button">&times;</button>`;
            tag.querySelector('button').addEventListener('click', () => removeIngredient(ingredient));
            pantryTagsContainer.appendChild(tag);
        });
        searchPantryBtn.disabled = pantryIngredients.length === 0;
    };

    const searchByPantryIngredients = async () => {
        if (pantryIngredients.length === 0) return;
        closePantryModal();

        const label = pantryIngredients.join(', ');
        const mealDbPromise = (async () => {
            const recipePromises = pantryIngredients.map(ing =>
                fetch(`${API_BASE_URL}filter.php?i=${encodeURIComponent(ing)}`).then(res => res.json())
            );
            const results = await Promise.all(recipePromises);

            const mealMap = new Map();
            results.forEach(result => {
                if (result.meals) {
                    result.meals.forEach(meal => {
                        const count = (mealMap.get(meal.idMeal)?.count || 0) + 1;
                        mealMap.set(meal.idMeal, { meal, count });
                    });
                }
            });

            const sortedMeals = Array.from(mealMap.values()).sort((a, b) => b.count - a.count).map(item => item.meal);
            if (sortedMeals.length === 0) return [];

            const groupedByCount = {};
            sortedMeals.forEach(meal => {
                const count = mealMap.get(meal.idMeal).count;
                if (!groupedByCount[count]) groupedByCount[count] = [];
                groupedByCount[count].push(meal);
            });

            return Object.keys(groupedByCount)
                .sort((a, b) => b - a)
                .flatMap(count => shuffleArray(groupedByCount[count]));
        })();

        await renderCombinedResults({
            queryLabel: label,
            titleText: `Your Suggested Recipes 🧑‍🍳`,
            container: pantryResultsContainer,
            slider: pantryResultsSlider,
            titleEl: pantryResultsTitle,
            countEl: pantryResultsCount,
            mealDbPromise,
            spoonParams: {
                includeIngredients: pantryIngredients.join(','),
                sort: 'max-used-ingredients',
                number: 15
            }
        });
    };

    // --- Unified Search (MealDB + Spoonacular combined) ---
    const handleUnifiedSearch = async () => {
        const term = unifiedSearchInput.value.trim();
        if (!term) return;

        const mealDbPromise = (async () => {
            const byName = await fetch(`${API_BASE_URL}search.php?s=${encodeURIComponent(term)}`).then(r => r.json());
            if (byName.meals) return shuffleArray(byName.meals);
            // Fallback to ingredient or area filter when name search has no matches
            const byIng = await fetch(`${API_BASE_URL}filter.php?i=${encodeURIComponent(term)}`).then(r => r.json());
            if (byIng.meals) return shuffleArray(byIng.meals);
            const byArea = await fetch(`${API_BASE_URL}filter.php?a=${encodeURIComponent(term)}`).then(r => r.json());
            return byArea.meals ? shuffleArray(byArea.meals) : [];
        })();

        await renderCombinedResults({
            queryLabel: term,
            titleText: `Search Results for "${term}" 🔍`,
            container: manualSearchContainer,
            slider: manualSearchSlider,
            titleEl: searchResultsTitle,
            countEl: searchResultsCount,
            mealDbPromise,
            spoonParams: { query: term, number: 15 }
        });
    };

    // --- Event Listeners & Initial Load ---
    const initializePage = async () => {
        toggleLoader(true);

        const sectionsToLoad = [
            { query: 'Pasta', elementId: 'pasta-slider' },
            { query: 'Seafood', elementId: 'seafood-slider' },
            { query: 'Dessert', elementId: 'dessert-slider' },
            { query: 'Chicken', elementId: 'chicken-slider' },
            { query: 'Vegetarian', elementId: 'vegetarian-slider' }
        ];

        // Show skeleton loaders for all sliders first
        sectionsToLoad.forEach(({ elementId }) => {
            const container = document.getElementById(elementId);
            if (container) showSkeletonLoader(container);
        });
        showSkeletonLoader(sliderContainer);

        // Load new sections
        loadSeasonalContent();
        loadTrendingContent();

        const fetchSection = async ({ query, elementId }) => {
            const container = document.getElementById(elementId);
            if (!container) return;
            try {
                const response = await fetch(`${API_BASE_URL}filter.php?c=${query}`);
                const data = await response.json();
                if (data.meals) {
                    // Randomize the order of meals to keep content fresh
                    const shuffledMeals = shuffleArray(data.meals);
                    displayInfiniteSlider(shuffledMeals, container);
                }
            } catch (error) {
                console.error(`Error fetching ${query}:`, error);
                // Show container even if there's an error to prevent it from staying hidden
                container.classList.add('loaded');
            }
        };

        // Load all sections in parallel
        const sectionPromises = sectionsToLoad.map(fetchSection);

        // Load random meals for the main slider
        const randomMealsPromise = (async () => {
            try {
                const randomMealsPromises = Array.from({ length: 25 }, () => fetch(`${API_BASE_URL}random.php`).then(res => res.json()));
                const results = await Promise.all(randomMealsPromises);
                const allMeals = results.map(result => result.meals[0]).filter(Boolean);

                // Remove duplicates by meal ID and take first 20
                const uniqueMeals = [];
                const seenIds = new Set();
                for (const meal of allMeals) {
                    if (!seenIds.has(meal.idMeal)) {
                        seenIds.add(meal.idMeal);
                        uniqueMeals.push(meal);
                        if (uniqueMeals.length >= 20) break;
                    }
                }

                displayInfiniteSlider(uniqueMeals, sliderContainer);
            } catch (error) {
                console.error('Error fetching random meals:', error);
                sliderContainer.classList.add('loaded');
            }
        })();

        // Wait for all content to load
        await Promise.all([...sectionPromises, randomMealsPromise]);

        // Start animations after a delay to ensure sliders are loaded
        setTimeout(() => {
            allSliders.forEach(slider => {
                if (
                    slider.id !== 'pantry-results-slider' &&
                    slider.id !== 'manual-search-slider'
                ) {
                    startSliderAnimation(slider);
                }
            });
        }, 600);

        toggleLoader(false);
    };

    searchTypeSelect.addEventListener('change', (e) => {
        const type = e.target.value;
        searchValueContainer.classList.toggle('hidden', !type);
        if (type) {
            fetchAndPopulateFilterOptions(type);
        } else {
            hideAllDynamicSections();
            allSliders.forEach(slider => startSliderAnimation(slider));
        }
    });

    searchValueSelect.addEventListener('change', (e) => {
        const type = searchTypeSelect.value;
        const value = e.target.value;
        if (value) handleSearch(type, value);
    });

    allSliders.forEach(slider => {
        slider.addEventListener('mouseenter', () => stopSliderAnimation(slider));
        slider.addEventListener('mouseleave', () => startSliderAnimation(slider));
    });

    // Add left/right arrow controls to every slider for smooth manual browsing
    const initSliderNavControls = () => {
        allSliders.forEach(slider => {
            if (slider.parentElement?.classList.contains('slider-viewport')) return;

            const viewport = document.createElement('div');
            viewport.className = 'slider-viewport';
            slider.parentNode.insertBefore(viewport, slider);
            viewport.appendChild(slider);

            const prevBtn = document.createElement('button');
            prevBtn.type = 'button';
            prevBtn.className = 'slider-nav-btn prev';
            prevBtn.setAttribute('aria-label', 'Scroll recipes left');
            prevBtn.innerHTML = '<i class="fa fa-chevron-left"></i>';

            const nextBtn = document.createElement('button');
            nextBtn.type = 'button';
            nextBtn.className = 'slider-nav-btn next';
            nextBtn.setAttribute('aria-label', 'Scroll recipes right');
            nextBtn.innerHTML = '<i class="fa fa-chevron-right"></i>';

            prevBtn.addEventListener('click', () => {
                stopSliderAnimation(slider);
                slider.scrollBy({ left: -580, behavior: 'smooth' });
            });

            nextBtn.addEventListener('click', () => {
                stopSliderAnimation(slider);
                slider.scrollBy({ left: 580, behavior: 'smooth' });
            });

            viewport.appendChild(prevBtn);
            viewport.appendChild(nextBtn);
        });
    };

    initSliderNavControls();

    randomMealBtn.addEventListener('click', handleRandomMeal);
    unifiedSearchBtn.addEventListener('click', handleUnifiedSearch);
    unifiedSearchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); handleUnifiedSearch(); }
    });
    if (unifiedSearchClear) {
        unifiedSearchInput.addEventListener('input', () => {
            unifiedSearchClear.classList.toggle('hidden', unifiedSearchInput.value.trim().length === 0);
        });
        unifiedSearchClear.addEventListener('click', () => {
            unifiedSearchInput.value = '';
            unifiedSearchClear.classList.add('hidden');
            unifiedSearchInput.focus();
        });
    }
    if (clearSearchBtn) {
        clearSearchBtn.addEventListener('click', () => {
            manualSearchContainer.classList.add('hidden');
            unifiedSearchInput.value = '';
            if (unifiedSearchClear) unifiedSearchClear.classList.add('hidden');
            searchTypeSelect.value = '';
            searchValueContainer.classList.add('hidden');
            allSliders.forEach(slider => {
                if (slider.id !== 'pantry-results-slider' && slider.id !== 'manual-search-slider') {
                    startSliderAnimation(slider);
                }
            });
        });
    }
    if (clearPantryResultsBtn) {
        clearPantryResultsBtn.addEventListener('click', () => {
            pantryResultsContainer.classList.add('hidden');
            allSliders.forEach(slider => {
                if (slider.id !== 'pantry-results-slider' && slider.id !== 'manual-search-slider') {
                    startSliderAnimation(slider);
                }
            });
        });
    }
    if (scrollTopBtn) {
        window.addEventListener('scroll', () => {
            scrollTopBtn.classList.toggle('visible', window.scrollY > 450);
        }, { passive: true });
        scrollTopBtn.addEventListener('click', () => {
            window.scrollTo({ top: 0, behavior: 'smooth' });
        });
    }
    pantrySearchBtn.addEventListener('click', openPantryModal);
    closePantryModalBtn.addEventListener('click', closePantryModal);
    addIngredientBtn.addEventListener('click', addIngredient);
    searchPantryBtn.addEventListener('click', searchByPantryIngredients);
    profileBtn.addEventListener('click', () => window.location.href = 'profile.html');
    pantryIngredientInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); addIngredient(); }
    });

    pantryModal.addEventListener('click', (e) => { if (e.target === pantryModal) closePantryModal(); });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (pantryModal.classList.contains('show')) closePantryModal();
        }
    });

    initializePage();
    renderPantryTags();
});
