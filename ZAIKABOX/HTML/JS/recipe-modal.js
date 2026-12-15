// =============================================================================
// recipe-modal.js — Unified View Recipe Modal for ZaikaBox
// Renders MealDB recipes, Spoonacular recipes, Cocktails, and Profile bookmarks
// with consistent structure: Overview + Time/Meta + Nutrition + Ingredients + Steps.
// =============================================================================

let activeModalCleanup = null;

function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function stripHtml(html) {
    if (!html) return '';
    try {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        return (doc.body.textContent || '').trim();
    } catch {
        return String(html).replace(/<[^>]*>/g, '').trim();
    }
}

export function getCuisineFlag(area) {
    const flags = {
        Italian: '🇮🇹',
        Mexican: '🇲🇽',
        Chinese: '🇨🇳',
        Indian: '🇮🇳',
        French: '🇫🇷',
        Japanese: '🇯🇵',
        Thai: '🇹🇭',
        Greek: '🇬🇷',
        Spanish: '🇪🇸',
        American: '🇺🇸',
        British: '🇬🇧',
        Turkish: '🇹🇷',
        Moroccan: '🇲🇦',
        Lebanese: '🇱🇧',
        Russian: '🇷🇺',
        Korean: '🇰🇷',
        Vietnamese: '🇻🇳',
        Canadian: '🇨🇦',
        Irish: '🇮🇪',
        Jamaican: '🇯🇲',
        Malaysian: '🇲🇾',
        Polish: '🇵🇱',
        Portuguese: '🇵🇹'
    };
    return flags[area] || '🌍';
}

export function estimateCookingTime(instructions = '', ingredients = []) {
    const text = instructions.toLowerCase();
    const timeMatches = text.match(/(\d+)\s*(hour|hr|minute|min)/g);
    if (timeMatches) {
        const totalMinutes = timeMatches.reduce((total, match) => {
            const num = parseInt(match, 10);
            const isHour = match.includes('hour') || match.includes('hr');
            return total + (Number.isNaN(num) ? 0 : isHour ? num * 60 : num);
        }, 0);
        if (totalMinutes > 60) return '1+ hrs';
        if (totalMinutes > 30) return '30–60 min';
        if (totalMinutes > 0) return 'Under 30 min';
    }

    const longKeywords = ['bake', 'roast', 'slow cook', 'simmer', 'braise', 'marinate'];
    const mediumKeywords = ['fry', 'sauté', 'saute', 'grill', 'steam', 'boil'];
    if (longKeywords.some(k => text.includes(k)) || ingredients.length > 12) return '1+ hrs';
    if (mediumKeywords.some(k => text.includes(k)) || ingredients.length > 8) return '30–60 min';
    return 'Under 30 min';
}

export function estimateDifficulty(instructions = '', ingredients = []) {
    const text = instructions.toLowerCase();
    const sentenceCount = instructions.split('.').filter(Boolean).length;
    const expertKeywords = ['tempering', 'flambé', 'flambe', 'confit', 'sous vide', 'julienne', 'brunoise', 'chiffonade'];
    const intermediateKeywords = ['sauté', 'saute', 'braise', 'reduce', 'emulsify', 'fold', 'whisk', 'knead'];

    if (expertKeywords.some(k => text.includes(k)) || ingredients.length > 15 || sentenceCount > 10) return 'Expert';
    if (intermediateKeywords.some(k => text.includes(k)) || ingredients.length > 8 || sentenceCount > 6) return 'Intermediate';
    return 'Beginner';
}

export function estimateMealNutrition(ingredients = [], category = '') {
    const presets = {
        Dessert: { calories: 430, protein: 6, carbs: 58, fat: 19 },
        Beef: { calories: 510, protein: 34, carbs: 22, fat: 30 },
        Pork: { calories: 470, protein: 30, carbs: 20, fat: 28 },
        Lamb: { calories: 495, protein: 32, carbs: 18, fat: 31 },
        Chicken: { calories: 380, protein: 33, carbs: 20, fat: 16 },
        Seafood: { calories: 310, protein: 28, carbs: 16, fat: 13 },
        Pasta: { calories: 440, protein: 15, carbs: 62, fat: 14 },
        Vegetarian: { calories: 290, protein: 11, carbs: 38, fat: 10 },
        Vegan: { calories: 265, protein: 10, carbs: 40, fat: 8 },
        Breakfast: { calories: 350, protein: 14, carbs: 42, fat: 14 },
        Side: { calories: 195, protein: 5, carbs: 26, fat: 8 },
        Starter: { calories: 230, protein: 9, carbs: 22, fat: 11 }
    };

    const base = { ...(presets[category] || { calories: 360, protein: 18, carbs: 36, fat: 15 }) };
    const text = ingredients.map(i => (i.name || '').toLowerCase()).join(' ');

    const highFat = ['butter', 'oil', 'cream', 'cheese', 'bacon', 'coconut milk', 'mayonnaise'];
    const highCarb = ['rice', 'pasta', 'noodles', 'sugar', 'flour', 'potato', 'bread', 'honey'];
    const highProt = ['chicken', 'beef', 'pork', 'fish', 'salmon', 'shrimp', 'egg', 'lentil', 'chickpea', 'tofu', 'paneer'];

    const fatHits = highFat.filter(k => text.includes(k)).length;
    const carbHits = highCarb.filter(k => text.includes(k)).length;
    const protHits = highProt.filter(k => text.includes(k)).length;

    const protein = Math.max(4, base.protein + protHits * 4);
    const carbs = Math.max(4, base.carbs + carbHits * 6);
    const fat = Math.max(3, base.fat + fatHits * 4);
    const calories = Math.round(base.calories + fatHits * 35 + carbHits * 25 + protHits * 20);

    return {
        calories: `${calories}`,
        caloriesUnit: 'kcal',
        protein: `${protein}g`,
        carbs: `${carbs}g`,
        fat: `${fat}g`,
        proteinNum: protein,
        carbsNum: carbs,
        fatNum: fat,
        isEstimated: true
    };
}

export function estimateCocktailNutrition(drink, ingredients = []) {
    const isAlcoholic = drink.strAlcoholic === 'Alcoholic';
    const text = ingredients.map(i => (i.name || '').toLowerCase()).join(' ');
    const hasCream = ['cream', 'milk', 'baileys', 'ice cream', 'coconut'].some(k => text.includes(k));
    const hasSyrupOrJuice = ['syrup', 'sugar', 'juice', 'grenadine', 'cola', 'soda', 'liqueur', 'honey'].some(k => text.includes(k));

    const calories = (isAlcoholic ? 145 : 70) + (hasCream ? 90 : 0) + (hasSyrupOrJuice ? 45 : 15);
    const carbs = (isAlcoholic ? 8 : 14) + (hasSyrupOrJuice ? 12 : 2);
    const fat = hasCream ? 7 : 0;
    const protein = hasCream ? 2 : 0;

    return {
        calories: `${calories}`,
        caloriesUnit: 'kcal',
        protein: `${protein}g`,
        carbs: `${carbs}g`,
        fat: `${fat}g`,
        proteinNum: protein,
        carbsNum: carbs,
        fatNum: fat,
        isEstimated: true
    };
}

export function splitInstructionSteps(rawText) {
    if (!rawText) return [];
    const formatted = rawText.replace(/\r\n/g, '\n').replace(/\n+/g, '\n').trim();
    if (!formatted) return [];

    // Check for explicit line breaks or numbered steps
    const lines = formatted.split('\n').map(l => l.trim()).filter(Boolean);
    const numbered = formatted.split(/(?=(?:^|\n|\s)\d+\.\s)/).map(s => s.trim()).filter(Boolean);

    let steps = [];
    if (numbered.length > 1) {
        steps = numbered;
    } else if (lines.length > 2) {
        steps = lines;
    } else {
        const sentences = formatted.split(/(?<=\.)\s+/).filter(s => s.trim().length > 0);
        let current = '';
        sentences.forEach((sentence, idx) => {
            current += sentence.trim() + ' ';
            if (
                sentence.includes('minutes') ||
                sentence.includes('until') ||
                sentence.includes('then') ||
                sentence.includes('next') ||
                current.length > 180 ||
                idx === sentences.length - 1
            ) {
                if (current.trim()) {
                    steps.push(current.trim());
                    current = '';
                }
            }
        });
    }

    return steps
        .map(s => s.replace(/^(?:step\s*)?\d+[.:)]\s*/i, '').trim())
        .filter(s => s.length > 0);
}

/**
 * Normalize a TheMealDB meal object into the unified modal payload.
 */
export function normalizeMealDBRecipe(meal, { isBookmarked = false, onToggleBookmark = null } = {}) {
    const ingredients = [];
    for (let i = 1; i <= 20; i++) {
        const name = meal[`strIngredient${i}`]?.trim();
        const amount = meal[`strMeasure${i}`]?.trim();
        if (name) {
            ingredients.push({ name, amount: amount || 'As needed' });
        } else {
            break;
        }
    }

    const cookTime = estimateCookingTime(meal.strInstructions || '', ingredients);
    const difficulty = estimateDifficulty(meal.strInstructions || '', ingredients);
    const nutrition = estimateMealNutrition(ingredients, meal.strCategory || '');
    const steps = splitInstructionSteps(meal.strInstructions || '');

    const badges = [];
    if (meal.strArea) badges.push({ icon: 'fa-globe', label: `${getCuisineFlag(meal.strArea)} ${meal.strArea}`, tone: 'neutral' });
    if (meal.strCategory) badges.push({ icon: 'fa-cutlery', label: meal.strCategory, tone: 'primary' });
    if (meal.strTags) {
        meal.strTags.split(',').slice(0, 2).forEach(tag => {
            const clean = tag.trim();
            if (clean) badges.push({ icon: 'fa-tag', label: clean, tone: 'subtle' });
        });
    }

    return {
        id: meal.idMeal,
        title: meal.strMeal,
        image: meal.strMealThumb,
        badges,
        quickStats: [
            { icon: 'fa-clock-o', value: cookTime, label: 'Cook Time' },
            { icon: 'fa-signal', value: difficulty, label: 'Difficulty', difficultyClass: `difficulty-${difficulty.toLowerCase()}` },
            { icon: 'fa-users', value: '4–6', label: 'Servings' },
            { icon: 'fa-shopping-basket', value: `${ingredients.length} items`, label: 'Ingredients' }
        ],
        nutrition,
        ingredients,
        steps,
        youtubeUrl: meal.strYoutube || '',
        sourceUrl: meal.strSource || '',
        bookmark: onToggleBookmark ? { isBookmarked, onToggle: onToggleBookmark } : null,
        attribution: ''
    };
}

/**
 * Normalize a Spoonacular recipe object into the unified modal payload.
 */
export function normalizeSpoonacularRecipe(recipe) {
    const nutrients = recipe.nutrition?.nutrients || [];
    const findNutrient = (name) => nutrients.find(n => n.name?.toLowerCase() === name.toLowerCase());

    const cal = findNutrient('Calories');
    const prot = findNutrient('Protein');
    const carb = findNutrient('Carbohydrates');
    const fat = findNutrient('Fat');
    const fiber = findNutrient('Fiber');
    const sugar = findNutrient('Sugar');

    const proteinNum = prot ? Math.round(prot.amount) : 0;
    const carbsNum = carb ? Math.round(carb.amount) : 0;
    const fatNum = fat ? Math.round(fat.amount) : 0;

    const nutrition = {
        calories: cal ? `${Math.round(cal.amount)}` : 'N/A',
        caloriesUnit: 'kcal',
        protein: prot ? `${proteinNum}g` : 'N/A',
        carbs: carb ? `${carbsNum}g` : 'N/A',
        fat: fat ? `${fatNum}g` : 'N/A',
        proteinNum,
        carbsNum,
        fatNum,
        extras: [
            fiber ? { label: 'Fiber', value: `${Math.round(fiber.amount)}g` } : null,
            sugar ? { label: 'Sugar', value: `${Math.round(sugar.amount)}g` } : null
        ].filter(Boolean),
        isEstimated: false
    };

    const ingredients = Array.isArray(recipe.extendedIngredients)
        ? recipe.extendedIngredients.map(ing => {
            const amount = ing.amount !== undefined && ing.amount !== null
                ? `${Number(ing.amount.toFixed ? ing.amount.toFixed(2) : ing.amount)}${ing.unit ? ' ' + ing.unit : ''}`
                : '';
            return {
                name: ing.name || ing.originalName || 'Ingredient',
                amount: amount.trim() || 'To taste'
            };
        })
        : [];

    let steps = [];
    if (Array.isArray(recipe.analyzedInstructions) && recipe.analyzedInstructions.length > 0 && Array.isArray(recipe.analyzedInstructions[0].steps)) {
        steps = recipe.analyzedInstructions[0].steps
            .map(s => (s.step || '').trim())
            .filter(Boolean);
    }
    if (steps.length === 0 && recipe.instructions) {
        steps = splitInstructionSteps(stripHtml(recipe.instructions));
    }

    const mins = recipe.readyInMinutes || 0;
    let difficulty = 'Intermediate';
    if (mins > 0 && mins <= 25 && steps.length <= 6) difficulty = 'Beginner';
    else if (mins > 60 || steps.length > 10) difficulty = 'Expert';

    const badges = [];
    if (recipe.cuisines?.length) badges.push({ icon: 'fa-globe', label: `${getCuisineFlag(recipe.cuisines[0])} ${recipe.cuisines[0]}`, tone: 'neutral' });
    if (recipe.dishTypes?.length) badges.push({ icon: 'fa-cutlery', label: recipe.dishTypes[0], tone: 'primary' });
    if (recipe.vegetarian) badges.push({ icon: 'fa-leaf', label: 'Vegetarian', tone: 'green' });
    if (recipe.vegan) badges.push({ icon: 'fa-leaf', label: 'Vegan', tone: 'green' });
    if (recipe.glutenFree) badges.push({ icon: 'fa-check-circle', label: 'Gluten-Free', tone: 'subtle' });

    const summaryText = recipe.summary ? stripHtml(recipe.summary) : '';
    const shortSummary = summaryText
        ? summaryText.split(/(?<=\.)\s+/).slice(0, 2).join(' ')
        : '';

    return {
        id: recipe.id,
        title: recipe.title || 'Recipe',
        image: recipe.image || '',
        summary: shortSummary,
        badges,
        quickStats: [
            { icon: 'fa-clock-o', value: mins ? `${mins} min` : '30–45 min', label: 'Ready In' },
            { icon: 'fa-signal', value: difficulty, label: 'Difficulty', difficultyClass: `difficulty-${difficulty.toLowerCase()}` },
            { icon: 'fa-users', value: recipe.servings ? `${recipe.servings}` : '4', label: 'Servings' },
            { icon: 'fa-shopping-basket', value: `${ingredients.length} items`, label: 'Ingredients' }
        ],
        nutrition,
        ingredients,
        steps,
        youtubeUrl: '',
        sourceUrl: recipe.sourceUrl || '',
        bookmark: null,
        attribution: 'Recipe & nutrition data powered by Spoonacular'
    };
}

/**
 * Normalize a CocktailDB drink object into the unified modal payload.
 */
export function normalizeCocktailRecipe(drink) {
    const ingredients = [];
    for (let i = 1; i <= 15; i++) {
        const name = drink[`strIngredient${i}`]?.trim();
        if (!name) break;
        const amount = drink[`strMeasure${i}`]?.trim() || 'To taste';
        ingredients.push({ name, amount });
    }

    const nutrition = estimateCocktailNutrition(drink, ingredients);
    const steps = splitInstructionSteps(drink.strInstructions || '');
    const isAlcoholic = drink.strAlcoholic === 'Alcoholic';

    const badges = [];
    if (drink.strCategory) badges.push({ icon: 'fa-glass', label: drink.strCategory, tone: 'primary' });
    if (drink.strAlcoholic) badges.push({ icon: 'fa-info-circle', label: drink.strAlcoholic, tone: isAlcoholic ? 'green' : 'subtle' });
    if (drink.strGlass) badges.push({ icon: 'fa-cocktail', label: drink.strGlass, tone: 'neutral' });

    return {
        id: drink.idDrink,
        title: drink.strDrink,
        image: drink.strDrinkThumb,
        badges,
        quickStats: [
            { icon: 'fa-clock-o', value: '~5 min', label: 'Prep Time' },
            { icon: 'fa-signal', value: 'Beginner', label: 'Difficulty', difficultyClass: 'difficulty-beginner' },
            { icon: 'fa-users', value: '1 drink', label: 'Servings' },
            { icon: 'fa-shopping-basket', value: `${ingredients.length} items`, label: 'Ingredients' }
        ],
        nutrition,
        ingredients,
        steps,
        youtubeUrl: drink.strVideo || '',
        sourceUrl: '',
        bookmark: null,
        attribution: ''
    };
}

/**
 * Build the HTML for the Nutrition Facts block including macro bar.
 */
function buildNutritionSection(nutrition) {
    if (!nutrition) return '';

    const totalMacros = (nutrition.proteinNum || 0) + (nutrition.carbsNum || 0) + (nutrition.fatNum || 0);
    const pPct = totalMacros > 0 ? Math.round((nutrition.proteinNum / totalMacros) * 100) : 33;
    const cPct = totalMacros > 0 ? Math.round((nutrition.carbsNum / totalMacros) * 100) : 34;
    const fPct = totalMacros > 0 ? Math.max(0, 100 - pPct - cPct) : 33;

    const extrasHtml = Array.isArray(nutrition.extras) && nutrition.extras.length > 0
        ? `<div class="rv-nutrition-extras">${nutrition.extras.map(e => `<span><strong>${escapeHtml(e.label)}:</strong> ${escapeHtml(e.value)}</span>`).join('')}</div>`
        : '';

    return `
        <div class="rv-nutrition-card">
            <div class="rv-nutrition-header">
                <span class="rv-nutrition-title"><i class="fa fa-fire"></i> Nutrition Overview</span>
                <span class="rv-nutrition-note">${nutrition.isEstimated ? 'Estimated / serving' : 'Per serving'}</span>
            </div>
            <div class="nutrition-grid rv-nutrition-grid">
                <div class="nutrition-cell rv-nut-cal">
                    <span class="nutrition-value">${escapeHtml(nutrition.calories)}</span>
                    <span class="nutrition-label">Calories (${escapeHtml(nutrition.caloriesUnit || 'kcal')})</span>
                </div>
                <div class="nutrition-cell rv-nut-prot">
                    <span class="nutrition-value">${escapeHtml(nutrition.protein)}</span>
                    <span class="nutrition-label">Protein</span>
                </div>
                <div class="nutrition-cell rv-nut-carb">
                    <span class="nutrition-value">${escapeHtml(nutrition.carbs)}</span>
                    <span class="nutrition-label">Carbs</span>
                </div>
                <div class="nutrition-cell rv-nut-fat">
                    <span class="nutrition-value">${escapeHtml(nutrition.fat)}</span>
                    <span class="nutrition-label">Fat</span>
                </div>
            </div>
            ${totalMacros > 0 ? `
                <div class="rv-macro-bar" title="Macro split: ${pPct}% Protein • ${cPct}% Carbs • ${fPct}% Fat">
                    <span class="rv-macro-seg prot" style="width:${pPct}%"></span>
                    <span class="rv-macro-seg carb" style="width:${cPct}%"></span>
                    <span class="rv-macro-seg fat" style="width:${fPct}%"></span>
                </div>
                <div class="rv-macro-legend">
                    <span><i class="dot prot"></i> Protein ${pPct}%</span>
                    <span><i class="dot carb"></i> Carbs ${cPct}%</span>
                    <span><i class="dot fat"></i> Fat ${fPct}%</span>
                </div>
            ` : ''}
            ${extrasHtml}
        </div>
    `;
}

/**
 * Render and display the recreated View Recipe modal in #recipe-modal > #modal-content.
 */
export function openRecipeView(recipeData) {
    const recipeModal = document.getElementById('recipe-modal');
    const modalContent = document.getElementById('modal-content');
    if (!recipeModal || !modalContent) return;

    if (activeModalCleanup) {
        activeModalCleanup();
        activeModalCleanup = null;
    }

    const badgesHtml = (recipeData.badges || [])
        .map(b => `<span class="rv-badge rv-badge--${escapeHtml(b.tone || 'neutral')}"><i class="fa ${escapeHtml(b.icon || 'fa-tag')}"></i> ${escapeHtml(b.label)}</span>`)
        .join('');

    const statsHtml = (recipeData.quickStats || [])
        .map(s => `
            <div class="rv-stat-card">
                <i class="fa ${escapeHtml(s.icon)} rv-stat-icon"></i>
                <span class="rv-stat-value ${escapeHtml(s.difficultyClass || '')}">${escapeHtml(s.value)}</span>
                <span class="rv-stat-label">${escapeHtml(s.label)}</span>
            </div>
        `).join('');

    const ingredientsHtml = (recipeData.ingredients || []).length > 0
        ? recipeData.ingredients.map((ing, idx) => `
            <button type="button" class="rv-ingredient-item" data-index="${idx}" aria-pressed="false">
                <span class="rv-ing-check"><i class="fa fa-check"></i></span>
                <span class="rv-ing-name">${escapeHtml(ing.name)}</span>
                <span class="rv-ing-amount">${escapeHtml(ing.amount || 'As needed')}</span>
            </button>
        `).join('')
        : '<p class="rv-empty-msg">No ingredients listed for this recipe.</p>';

    const stepsHtml = (recipeData.steps || []).length > 0
        ? recipeData.steps.map((step, idx) => `
            <div class="rv-step-card" data-step="${idx + 1}">
                <div class="rv-step-num">${String(idx + 1).padStart(2, '0')}</div>
                <div class="rv-step-body">${escapeHtml(step)}</div>
            </div>
        `).join('')
        : '<p class="rv-empty-msg">No instructions available for this recipe.</p>';

    const bookmarkBtnHtml = recipeData.bookmark
        ? `<button type="button" class="rv-action-btn rv-btn-bookmark ${recipeData.bookmark.isBookmarked ? 'bookmarked' : ''}" id="rv-bookmark-btn">
                <i class="fa ${recipeData.bookmark.isBookmarked ? 'fa-heart' : 'fa-heart-o'}"></i>
                <span>${recipeData.bookmark.isBookmarked ? 'Bookmarked' : 'Save Recipe'}</span>
           </button>`
        : '';

    const youtubeBtnHtml = recipeData.youtubeUrl
        ? `<a href="${escapeHtml(recipeData.youtubeUrl)}" target="_blank" rel="noopener noreferrer" class="rv-action-btn rv-btn-youtube">
                <i class="fa fa-youtube-play"></i>
                <span>Watch Video</span>
           </a>`
        : '';

    const sourceBtnHtml = recipeData.sourceUrl
        ? `<a href="${escapeHtml(recipeData.sourceUrl)}" target="_blank" rel="noopener noreferrer" class="rv-action-btn rv-btn-source">
                <i class="fa fa-external-link"></i>
                <span>Original Recipe</span>
           </a>`
        : '';

    modalContent.innerHTML = `
        <div class="rv-shell">
            <button type="button" class="rv-close-btn" id="close-modal-btn" aria-label="Close recipe view">&times;</button>

            <div class="rv-overview">
                <div class="rv-media-col">
                    <div class="rv-image-frame">
                        <img src="${escapeHtml(recipeData.image)}" alt="${escapeHtml(recipeData.title)}" class="rv-image">
                    </div>
                    <div class="rv-actions">
                        ${bookmarkBtnHtml}
                        ${youtubeBtnHtml}
                        ${sourceBtnHtml}
                        <button type="button" class="rv-action-btn rv-btn-print" id="rv-print-btn" title="Print recipe">
                            <i class="fa fa-print"></i>
                            <span>Print</span>
                        </button>
                    </div>
                </div>

                <div class="rv-info-col">
                    ${badgesHtml ? `<div class="rv-badges">${badgesHtml}</div>` : ''}
                    <h2 class="rv-title">${escapeHtml(recipeData.title)}</h2>
                    ${recipeData.summary ? `<p class="rv-summary">${escapeHtml(recipeData.summary)}</p>` : ''}
                    <div class="rv-stats-grid">${statsHtml}</div>
                    ${buildNutritionSection(recipeData.nutrition)}
                </div>
            </div>

            <div class="rv-body">
                <section class="rv-section rv-ingredients-section">
                    <div class="rv-section-header">
                        <h3 class="rv-section-title">Ingredients</h3>
                        <span class="rv-count-pill">${(recipeData.ingredients || []).length} items</span>
                    </div>
                    <p class="rv-helper-hint">Tap an ingredient to check it off while prepping</p>
                    <div class="rv-ingredients-list">${ingredientsHtml}</div>
                </section>

                <section class="rv-section rv-instructions-section">
                    <div class="rv-section-header">
                        <h3 class="rv-section-title">Instructions</h3>
                        <span class="rv-count-pill">${(recipeData.steps || []).length} steps</span>
                    </div>
                    <div class="rv-steps-list">${stepsHtml}</div>
                </section>
            </div>

            ${recipeData.attribution ? `
                <div class="rv-footer">
                    <i class="fa fa-info-circle"></i>
                    <span>${escapeHtml(recipeData.attribution)}</span>
                </div>
            ` : ''}
        </div>
    `;

    // Interactive ingredient check-off
    modalContent.querySelectorAll('.rv-ingredient-item').forEach(btn => {
        btn.addEventListener('click', () => {
            const checked = btn.classList.toggle('checked');
            btn.setAttribute('aria-pressed', String(checked));
        });
    });

    // Interactive step highlight
    modalContent.querySelectorAll('.rv-step-card').forEach(card => {
        card.addEventListener('click', () => {
            card.classList.toggle('completed');
        });
    });

    // Print button
    const printBtn = modalContent.querySelector('#rv-print-btn');
    if (printBtn) {
        printBtn.addEventListener('click', () => window.print());
    }

    // Bookmark toggle
    const bookmarkBtn = modalContent.querySelector('#rv-bookmark-btn');
    if (bookmarkBtn && recipeData.bookmark?.onToggle) {
        bookmarkBtn.addEventListener('click', async () => {
            bookmarkBtn.disabled = true;
            try {
                const nextState = await recipeData.bookmark.onToggle();
                if (typeof nextState === 'boolean') {
                    bookmarkBtn.classList.toggle('bookmarked', nextState);
                    bookmarkBtn.innerHTML = `<i class="fa ${nextState ? 'fa-heart' : 'fa-heart-o'}"></i><span>${nextState ? 'Bookmarked' : 'Save Recipe'}</span>`;
                }
            } finally {
                bookmarkBtn.disabled = false;
            }
        });
    }

    const closeBtn = modalContent.querySelector('#close-modal-btn');
    const onBackdropClick = (e) => {
        if (e.target === recipeModal) closeRecipeView();
    };
    const onKeyDown = (e) => {
        if (e.key === 'Escape' && recipeModal.classList.contains('show')) {
            closeRecipeView();
        }
    };

    if (closeBtn) closeBtn.addEventListener('click', closeRecipeView);
    recipeModal.addEventListener('click', onBackdropClick);
    document.addEventListener('keydown', onKeyDown);

    activeModalCleanup = () => {
        recipeModal.removeEventListener('click', onBackdropClick);
        document.removeEventListener('keydown', onKeyDown);
    };

    modalContent.scrollTop = 0;
    recipeModal.classList.add('show');
    document.body.style.overflow = 'hidden';
}

export function showRecipeModalLoading(message = 'Loading recipe details...') {
    const recipeModal = document.getElementById('recipe-modal');
    const modalContent = document.getElementById('modal-content');
    if (!recipeModal || !modalContent) return;

    if (activeModalCleanup) {
        activeModalCleanup();
        activeModalCleanup = null;
    }

    modalContent.innerHTML = `
        <div class="rv-loading-state">
            <button type="button" class="rv-close-btn" id="close-modal-btn" aria-label="Close">&times;</button>
            <div class="spinner"></div>
            <p>${escapeHtml(message)}</p>
        </div>
    `;

    const closeBtn = modalContent.querySelector('#close-modal-btn');
    const onBackdropClick = (e) => { if (e.target === recipeModal) closeRecipeView(); };
    const onKeyDown = (e) => { if (e.key === 'Escape') closeRecipeView(); };
    if (closeBtn) closeBtn.addEventListener('click', closeRecipeView);
    recipeModal.addEventListener('click', onBackdropClick);
    document.addEventListener('keydown', onKeyDown);
    activeModalCleanup = () => {
        recipeModal.removeEventListener('click', onBackdropClick);
        document.removeEventListener('keydown', onKeyDown);
    };

    recipeModal.classList.add('show');
    document.body.style.overflow = 'hidden';
}

export function showRecipeModalError(message = 'Failed to load recipe details. Please try again.') {
    const recipeModal = document.getElementById('recipe-modal');
    const modalContent = document.getElementById('modal-content');
    if (!recipeModal || !modalContent) return;

    if (activeModalCleanup) {
        activeModalCleanup();
        activeModalCleanup = null;
    }

    modalContent.innerHTML = `
        <div class="rv-loading-state">
            <button type="button" class="rv-close-btn" id="close-modal-btn" aria-label="Close">&times;</button>
            <i class="fa fa-exclamation-circle rv-error-icon"></i>
            <p class="error-message">${escapeHtml(message)}</p>
        </div>
    `;

    const closeBtn = modalContent.querySelector('#close-modal-btn');
    const onBackdropClick = (e) => { if (e.target === recipeModal) closeRecipeView(); };
    const onKeyDown = (e) => { if (e.key === 'Escape') closeRecipeView(); };
    if (closeBtn) closeBtn.addEventListener('click', closeRecipeView);
    recipeModal.addEventListener('click', onBackdropClick);
    document.addEventListener('keydown', onKeyDown);
    activeModalCleanup = () => {
        recipeModal.removeEventListener('click', onBackdropClick);
        document.removeEventListener('keydown', onKeyDown);
    };

    recipeModal.classList.add('show');
    document.body.style.overflow = 'hidden';
}

export function closeRecipeView() {
    const recipeModal = document.getElementById('recipe-modal');
    if (!recipeModal) return;

    recipeModal.classList.remove('show');
    document.body.style.overflow = 'auto';

    if (activeModalCleanup) {
        activeModalCleanup();
        activeModalCleanup = null;
    }
}
