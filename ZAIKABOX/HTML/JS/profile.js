// ================= Profile Page Module =================
import { auth } from './firebase-config.js';
import { bookmarkManager } from './bookmarks.js';
import { openRecipeView, closeRecipeView, normalizeMealDBRecipe } from './recipe-modal.js';
import { onAuthStateChanged, updateProfile } from 'https://www.gstatic.com/firebasejs/10.12.0/firebase-auth.js';

document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const userNameEl = document.getElementById('user-name');
    const userEmailEl = document.getElementById('user-email');
    const bookmarkCountEl = document.getElementById('bookmark-count');
    const joinDateEl = document.getElementById('join-date');
    const bookmarksGrid = document.getElementById('bookmarks-grid');
    const emptyBookmarks = document.getElementById('empty-bookmarks');
    const profileLoader = document.getElementById('profile-loader');
    const clearAllBtn = document.getElementById('clear-all-bookmarks');
    const confirmationModal = document.getElementById('confirmation-modal');
    const confirmClearBtn = document.getElementById('confirm-clear');
    const cancelClearBtn = document.getElementById('cancel-clear');
    const backToHomeBtn = document.getElementById('back-to-home-btn');
    
    // Edit Name Elements
    const editNameBtn = document.getElementById('edit-name-btn');
    const editNameModal = document.getElementById('edit-name-modal');
    const editNameForm = document.getElementById('edit-name-form');
    const newNameInput = document.getElementById('new-name-input');
    const cancelEditNameBtn = document.getElementById('cancel-edit-name');

    // API Base URL
    const API_BASE_URL = 'https://www.themealdb.com/api/json/v1/1/';

    // State
    let userBookmarks = [];

    // Initialize page
    const initializePage = () => {
        showLoader(true);
        
        onAuthStateChanged(auth, async (user) => {
            if (user) {
                // Load profile info immediately (no async needed)
                loadUserProfile(user);
                // Load bookmarks in parallel
                loadUserBookmarks().finally(() => showLoader(false));
            } else {
                // Redirect to login if not authenticated
                window.location.replace('login.html');
            }
        });
    };

    // Load user profile information (synchronous - no need for async)
    const loadUserProfile = (user) => {
        userNameEl.textContent = user.displayName || 'Food Enthusiast';
        userEmailEl.textContent = user.email;
        
        // Calculate join date (using account creation date if available)
        const joinDate = user.metadata.creationTime 
            ? new Date(user.metadata.creationTime).toLocaleDateString('en-US', { 
                year: 'numeric', 
                month: 'short' 
              })
            : 'Recently';
        joinDateEl.textContent = joinDate;
    };

    // Load user bookmarks
    const loadUserBookmarks = async () => {
        try {
            userBookmarks = await bookmarkManager.getUserBookmarks();
            bookmarkCountEl.textContent = userBookmarks.length;
            
            if (userBookmarks.length > 0) {
                displayBookmarksGrid();
                clearAllBtn.disabled = false;
            } else {
                showEmptyState();
                clearAllBtn.disabled = true;
            }
        } catch (error) {
            console.error('Error loading bookmarks:', error);
            showEmptyState();
        }
    };

    // Display bookmarks in grid
    const displayBookmarksGrid = () => {
        bookmarksGrid.innerHTML = '';
        emptyBookmarks.classList.add('hidden');
        
        userBookmarks.forEach(bookmark => {
            const bookmarkCard = createBookmarkCard(bookmark);
            bookmarksGrid.appendChild(bookmarkCard);
        });
    };

    // Create bookmark card element
    const createBookmarkCard = (bookmark) => {
        const card = document.createElement('div');
        card.className = 'bookmark-recipe-card';
        card.dataset.mealId = bookmark.mealId;
        
        const bookmarkDate = bookmark.bookmarkedAt 
            ? (bookmark.bookmarkedAt.seconds 
                ? new Date(bookmark.bookmarkedAt.seconds * 1000).toLocaleDateString()
                : new Date(bookmark.bookmarkedAt).toLocaleDateString())
            : 'Unknown';
        
        card.innerHTML = `
            <img src="${bookmark.mealThumb}" alt="${bookmark.mealName}" class="bookmark-recipe-image" loading="lazy">
            <button class="bookmark-remove-btn" title="Remove bookmark">
                <i class="fa fa-times"></i>
            </button>
            <div class="bookmark-recipe-info">
                <h3 class="bookmark-recipe-title">${bookmark.mealName}</h3>
                <div class="bookmark-recipe-meta">
                    ${bookmark.mealCategory ? `<span class="bookmark-recipe-category">${bookmark.mealCategory}</span>` : ''}
                    ${bookmark.mealArea ? `<span class="bookmark-recipe-area">${bookmark.mealArea}</span>` : ''}
                </div>
                <div class="bookmark-recipe-date">Bookmarked: ${bookmarkDate}</div>
            </div>
        `;
        
        // Add click handler for viewing recipe
        card.addEventListener('click', (e) => {
            if (!e.target.closest('.bookmark-remove-btn')) {
                fetchAndShowRecipeDetails(bookmark.mealId);
            }
        });
        
        // Add remove bookmark handler
        const removeBtn = card.querySelector('.bookmark-remove-btn');
        removeBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            removeBookmark(bookmark.mealId);
        });
        
        return card;
    };

    // Show empty state
    const showEmptyState = () => {
        bookmarksGrid.innerHTML = '';
        emptyBookmarks.classList.remove('hidden');
        clearAllBtn.disabled = true;
    };

    // Remove individual bookmark
    const removeBookmark = async (mealId) => {
        try {
            await bookmarkManager.removeBookmark(mealId);
            await loadUserBookmarks(); // Refresh the display
        } catch (error) {
            console.error('Error removing bookmark:', error);
        }
    };

    // Clear all bookmarks
    const clearAllBookmarks = async () => {
        try {
            showLoader(true);
            
            // Remove all bookmarks
            const removePromises = userBookmarks.map(bookmark => 
                bookmarkManager.removeBookmark(bookmark.mealId)
            );
            
            await Promise.all(removePromises);
            await loadUserBookmarks(); // Refresh the display
            
            bookmarkManager.showToast('All bookmarks cleared', 'success');
        } catch (error) {
            console.error('Error clearing bookmarks:', error);
            bookmarkManager.showToast('Failed to clear bookmarks', 'error');
        } finally {
            showLoader(false);
        }
    };

    // Fetch and show recipe details in modal
    const fetchAndShowRecipeDetails = async (mealId) => {
        showLoader(true);
        try {
            const response = await fetch(`${API_BASE_URL}lookup.php?i=${mealId}`);
            const data = await response.json();
            if (data.meals && data.meals[0]) {
                displayRecipeModal(data.meals[0]);
            }
        } catch (error) {
            console.error('Error fetching recipe details:', error);
            bookmarkManager.showToast('Failed to load recipe details', 'error');
        } finally {
            showLoader(false);
        }
    };

    // Display recipe modal (unified with main page)
    const displayRecipeModal = (meal) => {
        const recipeData = normalizeMealDBRecipe(meal, {
            isBookmarked: true,
            onToggleBookmark: async () => {
                await bookmarkManager.removeBookmark(meal.idMeal);
                closeRecipeView();
                await loadUserBookmarks();
                return false;
            }
        });
        openRecipeView(recipeData);
    };

    // Show/hide loader
    const showLoader = (show) => {
        profileLoader.classList.toggle('show', show);
    };

    // Edit Name Functions
    const showEditNameModal = () => {
        const currentName = auth.currentUser?.displayName || 'Food Enthusiast';
        newNameInput.value = currentName;
        editNameModal.classList.add('show');
        document.body.style.overflow = 'hidden';
        newNameInput.focus();
        newNameInput.select();
    };

    const hideEditNameModal = () => {
        editNameModal.classList.remove('show');
        document.body.style.overflow = 'auto';
        newNameInput.value = '';
    };

    const updateUserName = async (newName) => {
        if (!auth.currentUser) return false;
        
        try {
            showLoader(true);
            
            // Update Firebase Auth profile
            await updateProfile(auth.currentUser, {
                displayName: newName.trim()
            });
            
            // Update the UI immediately
            userNameEl.textContent = newName.trim();
            
            // Show success message
            bookmarkManager.showToast('Name updated successfully!', 'success');
            
            return true;
        } catch (error) {
            console.error('Error updating name:', error);
            bookmarkManager.showToast('Failed to update name. Please try again.', 'error');
            return false;
        } finally {
            showLoader(false);
        }
    };

    // Show confirmation modal
    const showConfirmationModal = () => {
        confirmationModal.classList.add('show');
        document.body.style.overflow = 'hidden';
    };

    // Hide confirmation modal
    const hideConfirmationModal = () => {
        confirmationModal.classList.remove('show');
        document.body.style.overflow = 'auto';
    };

    // Event Listeners
    clearAllBtn.addEventListener('click', showConfirmationModal);
    confirmClearBtn.addEventListener('click', async () => {
        hideConfirmationModal();
        await clearAllBookmarks();
    });
    cancelClearBtn.addEventListener('click', hideConfirmationModal);
    
    backToHomeBtn.addEventListener('click', () => {
        window.location.href = 'index.html';
    });

    // Edit Name Event Listeners
    editNameBtn.addEventListener('click', showEditNameModal);
    cancelEditNameBtn.addEventListener('click', hideEditNameModal);
    
    editNameForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const newName = newNameInput.value.trim();
        
        if (!newName) {
            bookmarkManager.showToast('Please enter a valid name', 'error');
            return;
        }
        
        if (newName.length > 50) {
            bookmarkManager.showToast('Name must be 50 characters or less', 'error');
            return;
        }
        
        const success = await updateUserName(newName);
        if (success) {
            hideEditNameModal();
        }
    });

    // Modal event listeners
    confirmationModal.addEventListener('click', (e) => {
        if (e.target === confirmationModal) hideConfirmationModal();
    });
    
    editNameModal.addEventListener('click', (e) => {
        if (e.target === editNameModal) hideEditNameModal();
    });

    // Keyboard event listeners
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (confirmationModal.classList.contains('show')) hideConfirmationModal();
            if (editNameModal.classList.contains('show')) hideEditNameModal();
        }
    });

    // Initialize the page
    initializePage();
});