// State Management
let allReleases = [];
let activeCategory = 'All';
let searchQuery = '';
let isFetching = false;

// DOM Elements
const timelineFeed = document.getElementById('timeline-feed');
const searchInput = document.getElementById('search-input');
const clearSearchBtn = document.getElementById('clear-search');
const categoryPills = document.getElementById('category-pills');
const totalCountEl = document.getElementById('total-count');
const filteredCountEl = document.getElementById('filtered-count');
const syncTimeEl = document.getElementById('sync-time');
const refreshBtn = document.getElementById('refresh-btn');
const spinnerIcon = document.getElementById('spinner');

// Tweet Modal Elements
const tweetModal = document.getElementById('tweet-modal');
const tweetTextArea = document.getElementById('tweet-text');
const charCounter = document.getElementById('char-counter');
const closeModalBtn = document.getElementById('close-modal');
const cancelTweetBtn = document.getElementById('cancel-tweet');
const submitTweetBtn = document.getElementById('submit-tweet');
let activeTweetData = null;

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    fetchReleases();
    setupEventListeners();
});

// Fetch data from API
async function fetchReleases(forceRefresh = false) {
    if (isFetching) return;
    isFetching = true;
    
    // UI Loading state
    spinnerIcon.classList.add('spinning');
    refreshBtn.disabled = true;
    showSkeletonLoader();
    
    try {
        const url = `/api/releases${forceRefresh ? '?refresh=true' : ''}`;
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`API error: ${response.status}`);
        }
        
        const data = await response.json();
        if (data.status === 'success') {
            allReleases = data.releases;
            updateSyncTime(data.last_fetched);
            totalCountEl.textContent = allReleases.length;
            renderFeed();
        } else {
            showErrorState(data.message || 'Failed to fetch release notes.');
        }
    } catch (error) {
        console.error('Error fetching release notes:', error);
        showErrorState('Failed to connect to the server. Please check if backend is running.');
    } finally {
        isFetching = false;
        spinnerIcon.classList.remove('spinning');
        refreshBtn.disabled = false;
    }
}

// Update Sync Time Display
function updateSyncTime(timestamp) {
    const date = new Date(timestamp * 1000);
    const timeString = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    syncTimeEl.textContent = `Synced at ${timeString}`;
}

// Show Skeleton Loaders
function showSkeletonLoader() {
    timelineFeed.innerHTML = `
        <div class="skeleton-wrapper">
            <div class="skeleton-card"></div>
            <div class="skeleton-card"></div>
            <div class="skeleton-card"></div>
        </div>
    `;
}

// Show Error State
function showErrorState(message) {
    timelineFeed.innerHTML = `
        <div class="empty-state">
            <i class="fa-solid fa-triangle-exclamation empty-icon" style="color: var(--accent-red)"></i>
            <h3>Oops! Something went wrong</h3>
            <p>${message}</p>
            <button class="refresh-btn" onclick="fetchReleases(true)" style="margin-top: 10px;">
                <i class="fa-solid fa-rotate"></i> Retry
            </button>
        </div>
    `;
}

// Setup Event Listeners
function setupEventListeners() {
    // Search input field keypress / input
    let debounceTimer;
    searchInput.addEventListener('input', (e) => {
        searchQuery = e.target.value.toLowerCase().trim();
        
        // Show/hide clear search button
        if (searchQuery.length > 0) {
            clearSearchBtn.style.display = 'block';
        } else {
            clearSearchBtn.style.display = 'none';
        }
        
        clearTimeout(debounceTimer);
        debounceTimer = setTimeout(() => {
            renderFeed();
        }, 150);
    });

    // Clear search
    clearSearchBtn.addEventListener('click', () => {
        searchInput.value = '';
        searchQuery = '';
        clearSearchBtn.style.display = 'none';
        searchInput.focus();
        renderFeed();
    });

    // Category filter pills
    categoryPills.addEventListener('click', (e) => {
        const btn = e.target.closest('.pill-btn');
        if (!btn) return;
        
        // Toggle active class
        document.querySelectorAll('.pill-btn').forEach(p => p.classList.remove('active'));
        btn.classList.add('active');
        
        activeCategory = btn.dataset.category;
        renderFeed();
    });

    // Refresh button
    refreshBtn.addEventListener('click', () => {
        fetchReleases(true);
    });

    // Modal Close
    closeModalBtn.addEventListener('click', closeTweetModal);
    cancelTweetBtn.addEventListener('click', closeTweetModal);
    
    // Modal background click close
    tweetModal.addEventListener('click', (e) => {
        if (e.target === tweetModal) closeTweetModal();
    });

    // Character counter for textarea
    tweetTextArea.addEventListener('input', () => {
        const remaining = 280 - tweetTextArea.value.length;
        charCounter.textContent = remaining;
        
        // Dynamic coloring for counter
        charCounter.className = '';
        if (remaining <= 20 && remaining > 0) {
            charCounter.classList.add('warning');
        } else if (remaining <= 0) {
            charCounter.classList.add('danger');
        }
    });

    // Share to Twitter X Action
    submitTweetBtn.addEventListener('click', () => {
        const text = tweetTextArea.value;
        const encodedText = encodeURIComponent(text);
        const url = `https://twitter.com/intent/tweet?text=${encodedText}`;
        window.open(url, '_blank', 'width=600,height=400,resizable=yes');
        closeTweetModal();
    });
}

// Filter and Render Feed
function renderFeed() {
    if (allReleases.length === 0) return;

    // Filter releases
    const filtered = allReleases.filter(item => {
        // 1. Category Filter
        const matchesCategory = (activeCategory === 'All') || (item.type === activeCategory);
        
        // 2. Search Keyword Filter
        const matchesSearch = !searchQuery || 
            item.plain_text.toLowerCase().includes(searchQuery) ||
            item.type.toLowerCase().includes(searchQuery) ||
            item.date.toLowerCase().includes(searchQuery);
            
        return matchesCategory && matchesSearch;
    });

    // Update statistics
    filteredCountEl.textContent = filtered.length;

    if (filtered.length === 0) {
        renderEmptyState();
        return;
    }

    // Group items by Date
    const groups = {};
    filtered.forEach(item => {
        if (!groups[item.date]) {
            groups[item.date] = [];
        }
        groups[item.date].push(item);
    });

    // Clear feed
    timelineFeed.innerHTML = '';

    // Render grouped items (feed preserves chronological/newer-first order since parsed feed does)
    let staggerIndex = 0;
    Object.keys(groups).forEach(date => {
        const groupContainer = document.createElement('div');
        groupContainer.className = 'date-group';
        
        // Date Header Node
        const dateHeader = document.createElement('div');
        dateHeader.className = 'date-header';
        dateHeader.innerHTML = `
            <div class="date-node"></div>
            <h3 class="date-title">${date}</h3>
        `;
        groupContainer.appendChild(dateHeader);

        // Cards inside date group
        groups[date].forEach(item => {
            const card = document.createElement('div');
            card.className = 'release-card';
            // Stagger animation delay
            card.style.animationDelay = `${staggerIndex * 0.05}s`;
            staggerIndex++;

            const badgeClass = item.type.toLowerCase();
            
            card.innerHTML = `
                <div class="release-card-header">
                    <span class="type-badge ${badgeClass}">${item.type}</span>
                    <div class="card-actions">
                        <button class="action-btn copy-btn" title="Copy Content" data-id="${item.id}">
                            <i class="fa-regular fa-copy"></i>
                        </button>
                        <button class="action-btn tweet-btn" title="Tweet this update" data-id="${item.id}">
                            <i class="fa-brands fa-x-twitter"></i>
                        </button>
                    </div>
                </div>
                <div class="release-card-body">
                    ${item.content_html}
                </div>
                <div class="release-card-footer">
                    <a href="${item.link}" target="_blank" class="doc-link">
                        View official docs <i class="fa-solid fa-up-right-from-square"></i>
                    </a>
                </div>
            `;

            // Attach Copy Event
            const copyBtn = card.querySelector('.copy-btn');
            copyBtn.addEventListener('click', () => copyToClipboard(item, copyBtn));

            // Attach Tweet Event
            const tweetBtn = card.querySelector('.tweet-btn');
            tweetBtn.addEventListener('click', () => openTweetModal(item));

            groupContainer.appendChild(card);
        });

        timelineFeed.appendChild(groupContainer);
    });
}

// Render Empty State
function renderEmptyState() {
    timelineFeed.innerHTML = `
        <div class="empty-state">
            <i class="fa-solid fa-magnifying-glass empty-icon"></i>
            <h3>No updates found</h3>
            <p>We couldn't find any release notes matching your current filter criteria: <strong>"${activeCategory}"</strong> category with query <strong>"${searchQuery}"</strong>.</p>
            <button class="pill-btn active" style="margin-top: 10px;" onclick="resetFilters()">
                Reset Filters
            </button>
        </div>
    `;
}

// Reset filters
window.resetFilters = function() {
    searchInput.value = '';
    searchQuery = '';
    clearSearchBtn.style.display = 'none';
    
    // reset pills
    document.querySelectorAll('.pill-btn').forEach(p => p.classList.remove('active'));
    document.querySelector('.pill-btn[data-category="All"]').classList.add('active');
    activeCategory = 'All';
    
    renderFeed();
};

// Copy card plain text to clipboard
async function copyToClipboard(item, button) {
    const icon = button.querySelector('i');
    
    // Extract neat text details
    const textToCopy = `BigQuery Update [${item.date}] (${item.type}):\n\n${item.plain_text}\n\nLink: ${item.link}`;
    
    try {
        await navigator.clipboard.writeText(textToCopy);
        
        // Success animation feedback
        icon.className = 'fa-solid fa-check';
        button.style.borderColor = 'var(--accent-green)';
        button.style.color = 'var(--accent-green)';
        
        setTimeout(() => {
            icon.className = 'fa-regular fa-copy';
            button.style.borderColor = '';
            button.style.color = '';
        }, 2000);
    } catch (err) {
        console.error('Failed to copy text: ', err);
    }
}

// Open Tweet Composer Modal
function openTweetModal(item) {
    activeTweetData = item;
    
    // Format Tweet Text dynamically
    // Header format: BigQuery Update: [Type] ([Date])
    const headerText = `BigQuery Release: [${item.type}] (${item.date})\n\n`;
    const hashtags = `\n\n#BigQuery #GoogleCloud`;
    const linkText = `\nSource: ${item.link}`;
    
    // We want the total to fit in 280 characters
    const reservedLength = headerText.length + hashtags.length + linkText.length;
    const maxDescLength = 280 - reservedLength;
    
    let description = item.plain_text;
    
    // Truncate description if it exceeds max allowed size
    if (description.length > maxDescLength) {
        // subtract 3 for "..."
        description = description.substring(0, maxDescLength - 3).trim() + '...';
    }
    
    const fullTweetText = `${headerText}${description}${linkText}${hashtags}`;
    
    tweetTextArea.value = fullTweetText;
    charCounter.textContent = 280 - fullTweetText.length;
    
    // Update color bar
    charCounter.className = '';
    
    tweetModal.classList.add('active');
    tweetTextArea.focus();
}

// Close Tweet Composer Modal
function closeTweetModal() {
    tweetModal.classList.remove('active');
    activeTweetData = null;
}
