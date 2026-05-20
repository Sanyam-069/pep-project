/**
 * CINEBOOK PRO - COMPLETE MOVIE TICKET BOOKING SYSTEM
 * With Admin Portal, PDF Downloads, and Print Functionality
 * @version 3.0.0
 */

// ========================================
// GLOBAL CONSTANTS & CONFIGURATION
// ========================================
const CONFIG = {
    PRICE_PER_SEAT: 199,
    ROWS: 10,
    COLS: 10,
    ADMIN_PASSWORD: '12345',
    CITIES: ['Mumbai', 'Delhi-NCR', 'Bengaluru', 'Chennai', 'Kolkata', 'Hyderabad', 'Pune', 'Ahmedabad']
};

// ========================================
// UTILITY FUNCTIONS
// ========================================

/**
 * Show toast notification
 */
function showToast(message, type = 'success') {
    const toast = document.getElementById('toast');
    const toastMessage = document.getElementById('toastMessage');

    toastMessage.textContent = message;
    toast.style.background = type === 'success' ? '#2e7d32' : '#d32f2f';
    toast.classList.add('show');

    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

/**
 * Format seat number (e.g., 1A, 2B, etc.)
 */
function formatSeatNumber(row, col) {
    const rowNum = row + 1;
    const colLetter = String.fromCharCode(65 + col); // A=65, B=66, etc.
    return `${rowNum}${colLetter}`;
}

/**
 * Format date for display
 */
function formatDate(dateString) {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-IN', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

// ========================================
// MODULE 1: LOCATION DETECTION (FIXED - ACTUAL LOCATION)
// ========================================
const LocationModule = (function () {
    // Private variables
    let currentCity = localStorage.getItem('selectedCity') || null;
    let currentCoordinates = null;

    // DOM Elements
    const cityNameSpan = document.getElementById('cityName');
    const locationDropdown = document.getElementById('locationDropdown');
    const citySelect = document.getElementById('citySelect');
    const confirmCityBtn = document.getElementById('confirmCityBtn');
    const detectLocationBtn = document.getElementById('detectLocationBtn');

    // Cities list
    const CITIES = ['Mumbai', 'Delhi-NCR', 'Bengaluru', 'Chennai', 'Kolkata', 'Hyderabad', 'Pune', 'Ahmedabad'];

    /**
     * Initialize location module
     */
    function init() {
        // Populate city select
        CITIES.forEach(city => {
            const option = document.createElement('option');
            option.value = city;
            option.textContent = city;
            citySelect.appendChild(option);
        });

        // Check if city exists in localStorage
        if (currentCity) {
            updateCityDisplay(currentCity);
            citySelect.value = currentCity;
        } else {
            // Auto-detect on load
            detectUserLocation();
        }

        // Add event listeners
        detectLocationBtn.addEventListener('click', detectUserLocation);
        confirmCityBtn.addEventListener('click', confirmManualCity);
    }

    /**
     * Detect user's exact location using Geolocation API + Reverse Geocoding
     */
    function detectUserLocation() {
        if (!navigator.geolocation) {
            cityNameSpan.textContent = 'Select City';
            locationDropdown.classList.remove('hidden');
            showToast('❌ Geolocation not supported', 'error');
            return;
        }

        cityNameSpan.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Detecting...';

        const options = {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0
        };

        navigator.geolocation.getCurrentPosition(
            // Success - Got coordinates
            async (position) => {
                const { latitude, longitude } = position.coords;
                currentCoordinates = { lat: latitude, lng: longitude };

                console.log('📍 Got coordinates:', currentCoordinates);

                // Get city name from coordinates
                const cityName = await getCityFromCoordinates(latitude, longitude);

                if (cityName) {
                    updateCityDisplay(cityName);
                    saveCityToStorage(cityName);
                    locationDropdown.classList.add('hidden');
                    showToast(`📍 Location detected: ${cityName}`);
                } else {
                    // Fallback to approximate city
                    const approxCity = getApproximateCity(latitude, longitude);
                    updateCityDisplay(approxCity);
                    saveCityToStorage(approxCity);
                    locationDropdown.classList.add('hidden');
                    showToast(`📍 Approximate location: ${approxCity}`);
                }
            },
            // Error - Permission denied or other error
            (error) => {
                console.warn('Geolocation error:', error.message);
                handleGeolocationError(error);
            },
            options
        );
    }

    /**
     * Get city name from coordinates using Reverse Geocoding
     * Uses OpenStreetMap Nominatim API (free, no API key)
     */
    async function getCityFromCoordinates(lat, lng) {
        try {
            // Using OpenStreetMap Nominatim API
            const response = await fetch(
                `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=10&addressdetails=1`,
                {
                    headers: {
                        'Accept-Language': 'en', // Results in English
                        'User-Agent': 'CineBookPro-App' // Required by Nominatim
                    }
                }
            );

            if (!response.ok) {
                throw new Error('Failed to fetch location data');
            }

            const data = await response.json();

            // Extract city/town/village from address
            const address = data.address;
            let city = address.city ||
                address.town ||
                address.village ||
                address.suburb ||
                address.county ||
                address.state_district ||
                address.state;

            // Clean up city name
            if (city) {
                city = city.replace(/\s+/g, ' ').trim();

                // Map common variations to standard names
                const cityMappings = {
                    'Mumbai': ['Bombay', 'Mumbai', 'Mumbai City'],
                    'Delhi': ['New Delhi', 'Delhi', 'Delhi-NCR'],
                    'Bengaluru': ['Bangalore', 'Bengaluru'],
                    'Chennai': ['Madras', 'Chennai'],
                    'Kolkata': ['Calcutta', 'Kolkata'],
                    'Hyderabad': ['Hyderabad'],
                    'Pune': ['Poona', 'Pune'],
                    'Ahmedabad': ['Ahmedabad']
                };

                // Find matching standard city name
                for (const [standardName, variations] of Object.entries(cityMappings)) {
                    if (variations.some(v => city.includes(v) || v.includes(city))) {
                        return standardName;
                    }
                }

                return city;
            }

            return null;
        } catch (error) {
            console.error('Reverse geocoding error:', error);
            return null;
        }
    }

    /**
     * Get approximate city based on coordinates (fallback)
     */
    function getApproximateCity(lat, lng) {
        // Approximate coordinates for major Indian cities
        const cityCoordinates = [
            { name: 'Mumbai', lat: 19.0760, lng: 72.8777, range: 2.0 },
            { name: 'Delhi-NCR', lat: 28.6139, lng: 77.2090, range: 2.5 },
            { name: 'Bengaluru', lat: 12.9716, lng: 77.5946, range: 1.5 },
            { name: 'Chennai', lat: 13.0827, lng: 80.2707, range: 1.5 },
            { name: 'Kolkata', lat: 22.5726, lng: 88.3639, range: 1.5 },
            { name: 'Hyderabad', lat: 17.3850, lng: 78.4867, range: 1.5 },
            { name: 'Pune', lat: 18.5204, lng: 73.8567, range: 1.0 },
            { name: 'Ahmedabad', lat: 23.0225, lng: 72.5714, range: 1.0 }
        ];

        let nearestCity = 'Mumbai';
        let minDistance = Infinity;

        cityCoordinates.forEach(city => {
            const distance = Math.sqrt(
                Math.pow(lat - city.lat, 2) +
                Math.pow(lng - city.lng, 2)
            );
            if (distance < city.range && distance < minDistance) {
                minDistance = distance;
                nearestCity = city.name;
            }
        });

        return nearestCity;
    }

    /**
     * Handle geolocation errors
     */
    function handleGeolocationError(error) {
        let message = '';

        switch (error.code) {
            case error.PERMISSION_DENIED:
                message = '❌ Location access denied. Please select city manually.';
                cityNameSpan.textContent = 'Select City';
                locationDropdown.classList.remove('hidden');
                break;
            case error.POSITION_UNAVAILABLE:
                message = '❌ Location unavailable. Please select city manually.';
                cityNameSpan.textContent = 'Select City';
                locationDropdown.classList.remove('hidden');
                break;
            case error.TIMEOUT:
                message = '❌ Location timeout. Please select city manually.';
                cityNameSpan.textContent = 'Select City';
                locationDropdown.classList.remove('hidden');
                break;
            default:
                message = '❌ Unknown error. Please select city manually.';
                cityNameSpan.textContent = 'Select City';
                locationDropdown.classList.remove('hidden');
        }

        showToast(message, 'error');
    }

    /**
     * Confirm manually selected city
     */
    function confirmManualCity() {
        const selectedCity = citySelect.value;
        updateCityDisplay(selectedCity);
        saveCityToStorage(selectedCity);
        locationDropdown.classList.add('hidden');
        showToast(`📍 City set to: ${selectedCity}`);
    }

    /**
     * Update city display in header
     */
    function updateCityDisplay(city) {
        cityNameSpan.textContent = city;
        currentCity = city;
    }

    /**
     * Save city to localStorage
     */
    function saveCityToStorage(city) {
        localStorage.setItem('selectedCity', city);
        currentCity = city;
    }

    /**
     * Get current city
     */
    function getCurrentCity() {
        return currentCity || 'Mumbai';
    }

    /**
     * Get current coordinates
     */
    function getCurrentCoordinates() {
        return currentCoordinates;
    }

    // Public API
    return {
        init,
        getCurrentCity,
        getCurrentCoordinates,
        detectUserLocation
    };
})();

// ========================================
// MODULE 2: MOVIE DATA & SELECTION
// ========================================
const MovieModule = (function () {
    // Movie database - Array of Objects
    const movies = [
        {
            id: 'MOV001',
            name: 'Dune: Part Two',
            language: 'English',
            genre: 'Sci-Fi',
            poster: 'https://image.tmdb.org/t/p/w500/1pdfLvkbY9ohJlCjQH2CZjjYVvJ.jpg',
            shows: ['10:30 AM', '2:15 PM', '6:45 PM', '10:00 PM'],
            duration: '166 min',
            rating: '8.5',
            synopsis: 'Paul Atreides unites with Chani and the Fremen while seeking revenge against the conspirators who destroyed his family.',
            cast: 'Timothée Chalamet, Zendaya, Rebecca Ferguson, Javier Bardem'
        },
        {
            id: 'MOV002',
            name: 'Elemental',
            language: 'English',
            genre: 'Animation',
            poster: 'https://image.tmdb.org/t/p/w500/4Y1WNkd88JXmGfhtWR7dmDAo1T2.jpg',
            shows: ['11:00 AM', '3:30 PM', '8:00 PM'],
            duration: '101 min',
            rating: '7.7',
            synopsis: 'In a city where fire, water, land and air residents live together, a fiery young woman and a go-with-the-flow guy discover how much they have in common.',
            cast: 'Leah Lewis, Mamoudou Athie, Ronnie del Carmen, Shila Ommi'
        },
        {
            id: 'MOV003',
            name: 'Kung Fu Panda 4',
            language: 'English',
            genre: 'Animation',
            poster: 'https://image.tmdb.org/t/p/w500/kDp1vUBnMpe8ak4rjgl3cLELqjU.jpg',
            shows: ['12:15 PM', '4:20 PM', '7:30 PM'],
            duration: '94 min',
            rating: '8.2',
            synopsis: 'Po is tapping to become the Spiritual Leader of the Valley of Peace, but needs to find and train a new Dragon Warrior first.',
            cast: 'Jack Black, Awkwafina, Viola Davis, Dustin Hoffman'
        },
        {
            id: 'MOV004',
            name: 'Officer Black Belt',
            language: 'Korean',
            genre: 'Action',
            poster: 'https://image.tmdb.org/t/p/w500/pWOiCearczq7zmWo4ASbUIF6HYS.jpg',
            shows: ['1:45 PM', '5:50 PM', '9:15 PM'],
            duration: '109 min',
            rating: '7.4',
            synopsis: 'A talented martial artist who can\'t walk past a person in need unites with a probation officer to fight and prevent crime as a martial arts officer.',
            cast: 'Kim Woo-bin, Kim Sung-kyun, Lee Hae-young, Kim Yul-ho'
        },
        {
            id: 'MOV005',
            name: 'Godzilla x Kong',
            language: 'English',
            genre: 'Action',
            poster: 'https://image.tmdb.org/t/p/w500/z1p34vh7dEOnLDmyCrlUVLuoDzd.jpg',
            shows: ['10:00 AM', '1:30 PM', '5:00 PM', '8:30 PM'],
            duration: '115 min',
            rating: '7.5',
            synopsis: 'Two ancient titans, Godzilla and Kong, clash in an epic battle as humans unravel their intertwined origins and connection to Skull Island.',
            cast: 'Rebecca Hall, Brian Tyree Henry, Dan Stevens, Kaylee Hottle'
        },
        {
            id: 'MOV006',
            name: 'Beautiful Wedding',
            language: 'English',
            genre: 'Comedy',
            poster: 'https://image.tmdb.org/t/p/w500/cmeYlRD628KrijyY7thzwlV2KPT.jpg',
            shows: ['12:00 PM', '4:00 PM', '7:45 PM'],
            duration: '95 min',
            rating: '6.2',
            synopsis: 'Abby and Travis wake after a crazy night in Vegas as accidental newlyweds! With the mob on their heels, they flee to Mexico for a wild, weird honeymoon.',
            cast: 'Dylan Sprouse, Virginia Gardner, Rob Estes, Libe Barer'
        },
        {
            id: 'MOV007',
            name: 'No Way Up',
            language: 'English',
            genre: 'Action',
            poster: 'https://image.tmdb.org/t/p/w500/hu40Uxp9WtpL34jv3zyWLb5zEVY.jpg',
            shows: ['1:15 PM', '5:00 PM', '8:45 PM'],
            duration: '90 min',
            rating: '6.3',
            synopsis: 'Characters from different backgrounds are thrown together when their plane crashes into the Pacific Ocean, leading to a nightmare fight for survival.',
            cast: 'Phyllis Logan, Colm Meaney, Will Attenborough, James Carroll Jordan'
        },
        {
            id: 'MOV008',
            name: 'TMNT: Mutant Mayhem',
            language: 'English',
            genre: 'Animation',
            poster: 'https://image.tmdb.org/t/p/w500/gyh0eECE2IqrW8GWl3KoHBfc45j.jpg',
            shows: ['10:15 AM', '3:00 PM', '7:15 PM'],
            duration: '99 min',
            rating: '7.2',
            synopsis: 'The Turtle brothers set out to win the hearts of New Yorkers and be accepted as normal teenagers through acts of heroism alongside April O\'Neil.',
            cast: 'Micah Abbey, Shamon Brown Jr., Nicolas Cantu, Brady Noon, Jackie Chan'
        }
    ];

    // DOM Elements
    const moviesContainer = document.getElementById('moviesContainer');
    const searchInput = document.getElementById('searchMovies');
    const selectedMovieName = document.getElementById('selectedMovieName');
    const selectedMovieLanguage = document.getElementById('selectedMovieLanguage');
    const selectedMovieGenre = document.getElementById('selectedMovieGenre');
    const selectedShowTime = document.getElementById('selectedShowTime');

    // Current selection
    let currentMovie = null;
    let currentShow = null;
    let trailerInterval = null;

    /**
     * Initialize movie module
     */
    function init() {
        renderMovies(movies);
        searchInput.addEventListener('input', handleSearch);
        initCategoryFilters();
        initModalEvents();
    }

    /**
     * Initialize category filters
     */
    function initCategoryFilters() {
        const filterButtons = document.querySelectorAll('.filter-btn');
        filterButtons.forEach(btn => {
            btn.addEventListener('click', (e) => {
                filterButtons.forEach(b => b.classList.remove('active'));
                e.currentTarget.classList.add('active');
                
                const filter = e.currentTarget.dataset.filter;
                if (filter === 'all') {
                    renderMovies(movies);
                } else {
                    const filtered = movies.filter(m => m.genre === filter);
                    renderMovies(filtered);
                }
            });
        });
    }

    /**
     * Initialize details modal and trailer events
     */
    function initModalEvents() {
        const movieDetailsModal = document.getElementById('movieDetailsModal');
        const closeModalBtn = document.getElementById('closeModalBtn');
        const trailerModal = document.getElementById('trailerModal');
        const closeTrailerBtn = document.getElementById('closeTrailerBtn');
        const modalPlayTrailerBtn = document.getElementById('modalPlayTrailerBtn');

        // Close details modal
        closeModalBtn.addEventListener('click', closeModal);
        window.addEventListener('click', (e) => {
            if (e.target === movieDetailsModal) {
                closeModal();
            }
        });

        // Play and close trailer events
        modalPlayTrailerBtn.addEventListener('click', playTrailer);
        closeTrailerBtn.addEventListener('click', stopTrailer);
        window.addEventListener('click', (e) => {
            if (e.target === trailerModal) {
                stopTrailer();
            }
        });
    }

    /**
     * Open details modal and populate details
     */
    function openMovieDetails(movie) {
        currentMovie = movie; // temporarily set reference for trailer and showtimes
        
        document.getElementById('modalMoviePoster').src = movie.poster;
        document.getElementById('modalMovieTitle').textContent = movie.name;
        document.getElementById('modalMovieRating').innerHTML = `<i class="fas fa-star" style="color: var(--accent-gold); margin-right: 4px;"></i> ${movie.rating}`;
        document.getElementById('modalMovieDuration').innerHTML = `<i class="fas fa-clock" style="margin-right: 4px;"></i> ${movie.duration}`;
        document.getElementById('modalMovieLanguage').innerHTML = `<i class="fas fa-globe" style="margin-right: 4px;"></i> ${movie.language}`;
        document.getElementById('modalMovieGenre').innerHTML = `<i class="fas fa-tags" style="margin-right: 4px;"></i> ${movie.genre}`;
        document.getElementById('modalMovieSynopsis').textContent = movie.synopsis;
        document.getElementById('modalMovieCast').textContent = movie.cast;

        // Render Showtimes
        const container = document.getElementById('modalShowtimesContainer');
        container.innerHTML = '';
        movie.shows.forEach(show => {
            const btn = document.createElement('button');
            btn.className = 'btn-primary';
            btn.style.padding = '8px 18px';
            btn.style.fontSize = '0.92rem';
            btn.textContent = show;
            btn.addEventListener('click', () => {
                closeModal();
                selectMovie(movie, show);
            });
            container.appendChild(btn);
        });

        const movieDetailsModal = document.getElementById('movieDetailsModal');
        movieDetailsModal.classList.remove('hidden');
    }

    /**
     * Close details modal
     */
    function closeModal() {
        const movieDetailsModal = document.getElementById('movieDetailsModal');
        movieDetailsModal.classList.add('hidden');
    }

    /**
     * Play mock trailer countdown
     */
    function playTrailer() {
        const trailerModal = document.getElementById('trailerModal');
        const trailerCountdown = document.getElementById('trailerCountdown');
        
        trailerModal.classList.remove('hidden');
        
        let count = 10;
        trailerCountdown.textContent = count;
        
        if (trailerInterval) {
            clearInterval(trailerInterval);
        }
        
        trailerInterval = setInterval(() => {
            count--;
            trailerCountdown.textContent = count;
            if (count <= 0) {
                stopTrailer();
            }
        }, 1000);
    }

    /**
     * Stop mock trailer countdown
     */
    function stopTrailer() {
        const trailerModal = document.getElementById('trailerModal');
        trailerModal.classList.add('hidden');
        if (trailerInterval) {
            clearInterval(trailerInterval);
            trailerInterval = null;
        }
    }

    /**
     * Render movies dynamically
     */
    function renderMovies(moviesToRender) {
        moviesContainer.innerHTML = '';

        if (moviesToRender.length === 0) {
            moviesContainer.innerHTML = `
                <div class="no-movies">
                    <i class="fas fa-film"></i>
                    <h3>No movies found</h3>
                    <p>Try adjusting your search</p>
                </div>
            `;
            return;
        }

        moviesToRender.forEach(movie => {
            const movieCard = createMovieCard(movie);
            moviesContainer.appendChild(movieCard);
        });
    }

    /**
     * Create movie card element
     */
    function createMovieCard(movie) {
        const card = document.createElement('div');
        card.className = 'movie-card';
        card.dataset.movieId = movie.id;

        // Create showtimes HTML
        const showtimesHTML = movie.shows.map(show =>
            `<span class="show-badge" data-show="${show}">${show}</span>`
        ).join('');

        card.innerHTML = `
            <div class="movie-poster">
                <img src="${movie.poster}" alt="${movie.name}">
                <div class="play-btn-overlay">
                    <i class="fas fa-play"></i>
                </div>
            </div>
            <div class="movie-info">
                <div class="movie-name">${movie.name}</div>
                <div class="movie-meta">
                    <span>${movie.language}</span>
                    <span>•</span>
                    <span>${movie.genre}</span>
                    <span>•</span>
                    <span>${movie.rating} ⭐</span>
                </div>
                <div class="showtimes">
                    ${showtimesHTML}
                </div>
            </div>
        `;

        // Click event on card opens detailed modal
        card.addEventListener('click', () => {
            openMovieDetails(movie);
        });

        // Add click event to show badges
        card.querySelectorAll('.show-badge').forEach(badge => {
            badge.addEventListener('click', (e) => {
                e.stopPropagation();
                const showTime = badge.dataset.show;
                selectMovie(movie, showTime);
            });
        });

        return card;
    }

    /**
     * Handle movie selection
     */
    function selectMovie(movie, showTime) {
        currentMovie = movie;
        currentShow = showTime;

        // Update booking section header
        selectedMovieName.textContent = movie.name;
        selectedMovieLanguage.textContent = movie.language;
        selectedMovieGenre.textContent = movie.genre;
        selectedShowTime.textContent = showTime;

        // Hide movie section, show booking section
        document.getElementById('movieSection').classList.add('hidden');
        document.getElementById('bookingSection').classList.remove('hidden');
        document.getElementById('adminSection').classList.add('hidden');

        // Initialize seat layout for this movie+show
        SeatModule.initializeSeats(movie.id, showTime);
    }

    /**
     * Handle search functionality
     */
    function handleSearch(e) {
        const searchTerm = e.target.value.toLowerCase().trim();

        if (searchTerm === '') {
            renderMovies(movies);
            return;
        }

        // Search algorithm - O(n) complexity
        const filteredMovies = movies.filter(movie => {
            return (
                movie.name.toLowerCase().includes(searchTerm) ||
                movie.language.toLowerCase().includes(searchTerm) ||
                movie.genre.toLowerCase().includes(searchTerm)
            );
        });

        renderMovies(filteredMovies);
    }

    /**
     * Get current movie
     */
    function getCurrentMovie() {
        return currentMovie;
    }

    /**
     * Get current show
     */
    function getCurrentShow() {
        return currentShow;
    }

    /**
     * Get all movies
     */
    function getAllMovies() {
        return movies;
    }

    // Public API
    return {
        init,
        selectMovie,
        getCurrentMovie,
        getCurrentShow,
        getAllMovies
    };
})();

// ========================================
// MODULE 3: SEAT LAYOUT SYSTEM (CORE DSA)
// ========================================
const SeatModule = (function () {
    // Seat matrix - 10x10 2D Array
    let seatMatrix = [];
    let selectedSeats = []; // Array of {row, col} objects

    // Booked seats storage key
    let currentBookingKey = '';

    // Booking history stack (LIFO)
    let bookingHistoryStack = JSON.parse(localStorage.getItem('bookingHistory')) || [];

    // DOM Elements
    const seatGrid = document.getElementById('seatGrid');
    const selectedSeatsCount = document.getElementById('selectedSeatsCount');
    const totalAmount = document.getElementById('totalAmount');
    const proceedCheckbox = document.getElementById('proceedToPayCheckbox');
    const bookNowBtn = document.getElementById('bookNowBtn');

    /**
     * Get seat price based on row (VIP, Premium, Executive)
     */
    function getSeatPrice(row) {
        if (row < 2) return 350; // Rows A-B (VIP)
        if (row < 7) return 220; // Rows C-G (Premium)
        return 150;              // Rows H-J (Executive)
    }

    /**
     * Get seat category label
     */
    function getSeatCategory(row) {
        if (row < 2) return 'VIP Recliner';
        if (row < 7) return 'Premium Club';
        return 'Executive Classic';
    }

    /**
     * Initialize seats for a specific movie and show
     */
    function initializeSeats(movieId, showTime) {
        currentBookingKey = `booked_${movieId}_${showTime.replace(/[:\s]/g, '_')}`;

        // Load booked seats from localStorage
        const bookedSeats = loadBookedSeats();

        // Create fresh seat matrix
        seatMatrix = [];
        for (let i = 0; i < CONFIG.ROWS; i++) {
            const row = [];
            for (let j = 0; j < CONFIG.COLS; j++) {
                const seatId = `${i},${j}`;
                row.push(bookedSeats.includes(seatId) ? 'booked' : 'available');
            }
            seatMatrix.push(row);
        }

        // Clear selected seats
        selectedSeats = [];

        // Render seat grid
        renderSeatGrid();
        updateSummary();

        // Bind auto-suggest buttons
        const suggestButtons = document.querySelectorAll('.btn-suggest');
        suggestButtons.forEach(btn => {
            btn.removeEventListener('click', handleSuggestClick);
            btn.addEventListener('click', handleSuggestClick);
        });
    }

    /**
     * Handle auto-suggest consecutive seats click
     */
    function handleSuggestClick(e) {
        const requiredCount = parseInt(e.currentTarget.dataset.count);

        // Find consecutive seats using DSA
        const suggestions = findConsecutiveSeats(requiredCount);

        if (suggestions.length === 0) {
            showToast(`❌ No consecutive ${requiredCount} seats found!`, 'error');
            return;
        }

        // Choose the best suggestion (first available row starting from row 0)
        const best = suggestions[0];

        // Clear current selections
        selectedSeats = [];
        document.querySelectorAll('.seat').forEach(s => s.classList.remove('selected'));

        // Select proposed seats
        for (let col = best.startCol; col <= best.endCol; col++) {
            selectedSeats.push({ row: best.row, col: col });
            const seatEl = document.querySelector(`.seat[data-row="${best.row}"][data-col="${col}"]`);
            if (seatEl) {
                seatEl.classList.add('selected');
            }
        }

        updateSummary();
        const seatsFormatted = selectedSeats.map(s => formatSeatNumber(s.row, s.col)).join(', ');
        showToast(`✨ Suggested seats: ${seatsFormatted}`, 'success');
    }

    /**
     * Load booked seats from localStorage
     */
    function loadBookedSeats() {
        const stored = localStorage.getItem(currentBookingKey);
        return stored ? JSON.parse(stored) : [];
    }

    /**
     * Save booked seats to localStorage
     */
    function saveBookedSeats(bookedSeats) {
        localStorage.setItem(currentBookingKey, JSON.stringify(bookedSeats));
    }

    /**
     * Render the seat grid dynamically
     */
    function renderSeatGrid() {
        seatGrid.innerHTML = '';

        for (let i = 0; i < CONFIG.ROWS; i++) {
            const rowClass = i < 2 ? 'vip-seat' : (i < 7 ? 'premium-seat' : 'executive-seat');
            for (let j = 0; j < CONFIG.COLS; j++) {
                const seat = document.createElement('div');
                seat.className = `seat ${seatMatrix[i][j]} ${rowClass}`;
                seat.dataset.row = i;
                seat.dataset.col = j;

                // Check if seat is selected
                const isSelected = selectedSeats.some(s => s.row === i && s.col === j);
                if (isSelected && seatMatrix[i][j] !== 'booked') {
                    seat.classList.add('selected');
                }

                // Add seat number (e.g., 1A, 1B, etc.)
                seat.textContent = formatSeatNumber(i, j);

                // Add click event
                seat.addEventListener('click', handleSeatClick);

                seatGrid.appendChild(seat);
            }
        }
    }

    /**
     * Handle seat click events
     */
    function handleSeatClick(e) {
        const seat = e.currentTarget;
        const row = parseInt(seat.dataset.row);
        const col = parseInt(seat.dataset.col);

        // Don't allow clicking on booked seats
        if (seatMatrix[row][col] === 'booked') {
            showToast('❌ This seat is already booked!', 'error');
            return;
        }

        // Check if seat is already selected
        const seatIndex = selectedSeats.findIndex(s => s.row === row && s.col === col);

        if (seatIndex === -1) {
            // Add to selected seats
            selectedSeats.push({ row, col });
            seat.classList.add('selected');
            showToast(`✅ Seat ${formatSeatNumber(row, col)} selected`);
        } else {
            // Remove from selected seats
            selectedSeats.splice(seatIndex, 1);
            seat.classList.remove('selected');
        }

        updateSummary();
    }

    /**
     * Update booking summary
     */
    function updateSummary() {
        const count = selectedSeats.length;
        selectedSeatsCount.textContent = count;

        // Calculate dynamic total price based on tiers
        let total = 0;
        let categories = new Set();
        selectedSeats.forEach(s => {
            total += getSeatPrice(s.row);
            categories.add(getSeatCategory(s.row));
        });

        totalAmount.textContent = total;

        // Update category name text element
        const catNameEl = document.getElementById('selectedCategoryName');
        if (catNameEl) {
            if (categories.size === 0) {
                catNameEl.textContent = 'None';
            } else {
                catNameEl.textContent = Array.from(categories).join(' + ');
            }
        }

        // Enable/disable proceed checkbox
        proceedCheckbox.disabled = count === 0;
        if (count === 0) {
            proceedCheckbox.checked = false;
            bookNowBtn.disabled = true;
        }
    }

    /**
     * Find next best available seats (Searching Algorithm)
     * Used to suggest consecutive seats
     */
    function findConsecutiveSeats(requiredSeats = 2) {
        const availableConsecutive = [];

        for (let i = 0; i < CONFIG.ROWS; i++) {
            let consecutiveCount = 0;
            let startCol = -1;

            for (let j = 0; j < CONFIG.COLS; j++) {
                if (seatMatrix[i][j] === 'available' && !selectedSeats.some(s => s.row === i && s.col === j)) {
                    if (consecutiveCount === 0) startCol = j;
                    consecutiveCount++;

                    if (consecutiveCount >= requiredSeats) {
                        availableConsecutive.push({
                            row: i,
                            startCol: startCol,
                            endCol: j,
                            count: consecutiveCount
                        });
                    }
                } else {
                    consecutiveCount = 0;
                    startCol = -1;
                }
            }
        }

        return availableConsecutive;
    }

    /**
     * Get selected seats in readable format (e.g., "1A, 2B, 3C")
     */
    function getSelectedSeatsFormatted() {
        // Sort seats by row and column for better display
        const sortedSeats = [...selectedSeats].sort((a, b) => {
            if (a.row !== b.row) return a.row - b.row;
            return a.col - b.col;
        });

        return sortedSeats.map(s => formatSeatNumber(s.row, s.col)).join(', ');
    }

    /**
     * Get selected seats with details
     */
    function getSelectedSeatsDetails() {
        return selectedSeats.map(s => ({
            row: s.row,
            col: s.col,
            seatNumber: formatSeatNumber(s.row, s.col)
        }));
    }

    /**
     * Book selected seats permanently
     */
    function bookSelectedSeats() {
        // Mark seats as booked in matrix
        selectedSeats.forEach(({ row, col }) => {
            seatMatrix[row][col] = 'booked';
        });

        // Save to localStorage
        const bookedSeats = [];
        for (let i = 0; i < CONFIG.ROWS; i++) {
            for (let j = 0; j < CONFIG.COLS; j++) {
                if (seatMatrix[i][j] === 'booked') {
                    bookedSeats.push(`${i},${j}`);
                }
            }
        }
        saveBookedSeats(bookedSeats);

        // Get copy of selected seats before clearing
        const bookedSeatsList = [...selectedSeats];

        // Clear selected seats
        selectedSeats = [];

        // Re-render grid
        renderSeatGrid();
        updateSummary();

        return bookedSeatsList;
    }

    /**
     * Generate unique booking ID (Algorithm)
     * Format: BK + timestamp(hex) + random chars
     */
    function generateBookingId() {
        const timestamp = Date.now().toString(36).toUpperCase();
        const random = Math.random().toString(36).substring(2, 8).toUpperCase();
        const movieCode = MovieModule.getCurrentMovie()?.id.substring(3) || 'XXX';
        return `BK${timestamp}${random}${movieCode}`;
    }

    /**
     * Create booking object and add to stack
     */
    function createBooking(userDetails, bookedSeats) {
        const bookingId = generateBookingId();
        const movie = MovieModule.getCurrentMovie();
        const show = MovieModule.getCurrentShow();
        const city = LocationModule.getCurrentCity();
        const seatsFormatted = bookedSeats.map(s => formatSeatNumber(s.row, s.col)).join(', ');
        const seatsList = bookedSeats.map(s => formatSeatNumber(s.row, s.col));

        // Dynamic sum calculation
        const amount = bookedSeats.reduce((sum, s) => sum + getSeatPrice(s.row), 0);
        const pricePerSeatStr = bookedSeats.map(s => `₹${getSeatPrice(s.row)}`).join(', ');

        const bookingRecord = {
            id: bookingId,
            movieName: movie.name,
            movieId: movie.id,
            showTime: show,
            location: city,
            seats: seatsFormatted,
            seatsList: seatsList,
            amount: amount,
            customerName: userDetails.fullName,
            customerEmail: userDetails.email,
            customerPhone: userDetails.phone,
            timestamp: new Date().toISOString(),
            seatCount: bookedSeats.length,
            pricePerSeat: pricePerSeatStr,
            status: 'confirmed'
        };

        // Push to stack (LIFO)
        bookingHistoryStack.push(bookingRecord);

        // Keep only last 50 bookings
        if (bookingHistoryStack.length > 50) {
            bookingHistoryStack.shift();
        }

        // Save to localStorage
        localStorage.setItem('bookingHistory', JSON.stringify(bookingHistoryStack));

        return bookingRecord;
    }

    /**
     * Get all bookings
     */
    function getAllBookings() {
        return bookingHistoryStack;
    }

    /**
     * Update booking status
     */
    function updateBookingStatus(bookingId, newStatus) {
        const index = bookingHistoryStack.findIndex(b => b.id === bookingId);
        if (index !== -1) {
            bookingHistoryStack[index].status = newStatus;
            localStorage.setItem('bookingHistory', JSON.stringify(bookingHistoryStack));
            return true;
        }
        return false;
    }

    /**
     * Get current selected seats
     */
    function getSelectedSeats() {
        return [...selectedSeats];
    }

    /**
     * Check if any seats are selected
     */
    function hasSelectedSeats() {
        return selectedSeats.length > 0;
    }

    // Public API
    return {
        initializeSeats,
        bookSelectedSeats,
        createBooking,
        getSelectedSeats,
        getSelectedSeatsFormatted,
        getSelectedSeatsDetails,
        hasSelectedSeats,
        findConsecutiveSeats,
        getAllBookings,
        updateBookingStatus
    };
})();

// ========================================
// MODULE 4: PAYMENT & BOOKING FLOW
// ========================================
const PaymentModule = (function () {
    // DOM Elements
    const proceedCheckbox = document.getElementById('proceedToPayCheckbox');
    const bookNowBtn = document.getElementById('bookNowBtn');
    const userForm = document.getElementById('userForm');
    const fullNameInput = document.getElementById('fullName');
    const emailInput = document.getElementById('email');
    const phoneInput = document.getElementById('phone');
    const formError = document.getElementById('formError');
    const confirmBookingBtn = document.getElementById('confirmBookingBtn');
    const backToMoviesBtn = document.getElementById('backToMoviesBtn');

    /**
     * Initialize payment module
     */
    function init() {
        proceedCheckbox.addEventListener('change', handleProceedCheck);
        bookNowBtn.addEventListener('click', showUserForm);
        confirmBookingBtn.addEventListener('click', validateAndConfirm);
        backToMoviesBtn.addEventListener('click', goBackToMovies);
    }

    /**
     * Handle proceed checkbox change
     */
    function handleProceedCheck(e) {
        bookNowBtn.disabled = !e.target.checked;
    }

    /**
     * Show user details form
     */
    function showUserForm() {
        if (!proceedCheckbox.checked) return;
        userForm.classList.remove('hidden');
    }

    /**
     * Validate form and confirm booking
     */
    function validateAndConfirm() {
        // Get values
        const fullName = fullNameInput.value.trim();
        const email = emailInput.value.trim();
        const phone = phoneInput.value.trim();

        // Validation
        if (!fullName || !email || !phone) {
            showFormError('All fields are required');
            return;
        }

        if (!isValidEmail(email)) {
            showFormError('Please enter a valid email address');
            return;
        }

        if (!isValidPhone(phone)) {
            showFormError('Please enter a valid 10-digit mobile number');
            return;
        }

        // All validations passed
        processBooking({ fullName, email, phone });
    }

    /**
     * Email validation using regex
     */
    function isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    /**
     * Phone validation - exactly 10 digits
     */
    function isValidPhone(phone) {
        const phoneRegex = /^\d{10}$/;
        return phoneRegex.test(phone);
    }

    /**
     * Show form error message
     */
    function showFormError(message) {
        formError.textContent = message;
        setTimeout(() => {
            formError.textContent = '';
        }, 3000);
    }

    /**
     * Process the booking
     */
    function processBooking(userDetails) {
        // Get selected seats before booking
        const selectedSeats = SeatModule.getSelectedSeats();

        if (selectedSeats.length === 0) {
            showFormError('No seats selected');
            return;
        }

        // Book seats permanently and get the booked seats list
        const bookedSeats = SeatModule.bookSelectedSeats();

        // Create booking record with the actual booked seats
        const bookingRecord = SeatModule.createBooking(userDetails, bookedSeats);

        // Show success toast
        showToast('✅ Your seat has been successfully booked!');

        // Generate and display booking slip
        BookingSlipModule.generateSlip(bookingRecord);

        // Hide form
        userForm.classList.add('hidden');
        proceedCheckbox.checked = false;
        bookNowBtn.disabled = true;

        // Clear form
        fullNameInput.value = '';
        emailInput.value = '';
        phoneInput.value = '';
    }

    /**
     * Go back to movies section
     */
    function goBackToMovies() {
        document.getElementById('bookingSection').classList.add('hidden');
        document.getElementById('movieSection').classList.remove('hidden');
        document.getElementById('adminSection').classList.add('hidden');

        // Reset payment module
        proceedCheckbox.checked = false;
        bookNowBtn.disabled = true;
        userForm.classList.add('hidden');

        // Hide booking slip if visible
        document.getElementById('bookingSlipContainer').classList.add('hidden');
    }

    // Public API
    return {
        init
    };
})();

// ========================================
// MODULE 5: BOOKING SLIP GENERATION
// ========================================
const BookingSlipModule = (function () {
    const bookingSlipContainer = document.getElementById('bookingSlipContainer');

    /**
     * Generate and display booking slip
     */
    function generateSlip(booking) {
        const slipHTML = `
            <div class="booking-slip" id="bookingSlip">
                <div class="slip-header">
                    <h3><i class="fas fa-ticket-alt"></i> CineBook Pro</h3>
                    <div class="slip-id">${booking.id}</div>
                </div>
                
                <div class="slip-details">
                    <div class="detail-group">
                        <span class="detail-label">Movie</span>
                        <span class="detail-value">${booking.movieName}</span>
                    </div>
                    <div class="detail-group">
                        <span class="detail-label">Show Time</span>
                        <span class="detail-value">${booking.showTime}</span>
                    </div>
                    <div class="detail-group">
                        <span class="detail-label">Location</span>
                        <span class="detail-value">${booking.location}</span>
                    </div>
                    <div class="detail-group">
                        <span class="detail-label">Seats</span>
                        <span class="detail-value">${booking.seats}</span>
                    </div>
                    <div class="detail-group">
                        <span class="detail-label">Customer</span>
                        <span class="detail-value">${booking.customerName}</span>
                    </div>
                    <div class="detail-group">
                        <span class="detail-label">Price per Seat</span>
                        <span class="detail-value">₹${booking.pricePerSeat}</span>
                    </div>
                    <div class="detail-group">
                        <span class="detail-label">Number of Seats</span>
                        <span class="detail-value">${booking.seatCount}</span>
                    </div>
                    <div class="detail-group">
                        <span class="detail-label">Total Amount</span>
                        <span class="detail-value highlight">₹${booking.amount}</span>
                    </div>
                </div>
                
                <div class="slip-actions">
                    <button class="download-pdf-btn" data-booking='${JSON.stringify(booking).replace(/'/g, "&#39;")}'>
                        <i class="fas fa-file-pdf"></i> Download PDF
                    </button>
                    <button class="print-ticket-btn" data-booking='${JSON.stringify(booking).replace(/'/g, "&#39;")}'>
                        <i class="fas fa-print"></i> Print Ticket
                    </button>
                </div>
            </div>
        `;

        bookingSlipContainer.innerHTML = slipHTML;
        bookingSlipContainer.classList.remove('hidden');

        // Add event listeners
        document.querySelector('.download-pdf-btn').addEventListener('click', function (e) {
            const bookingData = JSON.parse(e.currentTarget.dataset.booking);
            downloadPDF(bookingData);
        });

        document.querySelector('.print-ticket-btn').addEventListener('click', function (e) {
            const bookingData = JSON.parse(e.currentTarget.dataset.booking);
            printTicket(bookingData);
        });
    }

    /**
     * Download ticket as PDF
     */
    function downloadPDF(booking) {
        showToast('📄 Generating PDF...');

        // Create a temporary div for PDF content
        const pdfContent = document.createElement('div');
        pdfContent.innerHTML = generatePDFHTML(booking);
        pdfContent.style.width = '800px';
        pdfContent.style.padding = '20px';
        pdfContent.style.background = 'white';
        pdfContent.style.color = 'black';
        document.body.appendChild(pdfContent);

        // Use html2canvas to convert to image then PDF
        html2canvas(pdfContent, {
            scale: 2,
            backgroundColor: '#ffffff'
        }).then(canvas => {
            const imgData = canvas.toDataURL('image/png');
            const { jsPDF } = window.jspdf;
            const pdf = new jsPDF({
                orientation: 'portrait',
                unit: 'px',
                format: [canvas.width * 0.75, canvas.height * 0.75]
            });

            pdf.addImage(imgData, 'PNG', 0, 0, canvas.width * 0.75, canvas.height * 0.75);
            pdf.save(`CineBook_Ticket_${booking.id}.pdf`);

            // Remove temporary div
            document.body.removeChild(pdfContent);
            showToast('✅ PDF downloaded successfully!');
        }).catch(error => {
            console.error('PDF generation error:', error);
            showToast('❌ Error generating PDF', 'error');
            document.body.removeChild(pdfContent);
        });
    }

    /**
     * Print ticket
     */
    function printTicket(booking) {
        const printWindow = window.open('', '_blank');
        const ticketHTML = generatePDFHTML(booking, true);

        printWindow.document.write(ticketHTML);
        printWindow.document.close();

        // Wait for content to load then print
        printWindow.onload = function () {
            setTimeout(() => {
                printWindow.print();
                printWindow.onafterprint = function () {
                    printWindow.close();
                };
            }, 500);
        };
    }

    /**
     * Generate PDF/Print HTML
     */
    function generatePDFHTML(booking, forPrint = false) {
        const currentDate = new Date().toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'long',
            year: 'numeric'
        });

        const currentTime = new Date().toLocaleTimeString('en-IN', {
            hour: '2-digit',
            minute: '2-digit'
        });

        // Create seat badges HTML
        const seatBadges = booking.seatsList.map(seat =>
            `<span style="
                display: inline-block;
                background: #f5b342;
                color: #0a0f1e;
                padding: 5px 12px;
                border-radius: 20px;
                font-weight: 600;
                margin: 3px;
                font-size: 14px;
            ">${seat}</span>`
        ).join('');

        return `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Movie Ticket - ${booking.id}</title>
                <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap" rel="stylesheet">
                <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.0.0/css/all.min.css">
                <style>
                    * {
                        margin: 0;
                        padding: 0;
                        box-sizing: border-box;
                    }
                    body {
                        font-family: 'Inter', sans-serif;
                        background: ${forPrint ? '#ffffff' : '#f0f2f5'};
                        display: flex;
                        justify-content: center;
                        align-items: center;
                        min-height: 100vh;
                        padding: 20px;
                    }
                    .ticket {
                        max-width: 750px;
                        width: 100%;
                        background: white;
                        border-radius: 24px;
                        overflow: hidden;
                        box-shadow: ${forPrint ? 'none' : '0 25px 50px -12px rgba(0,0,0,0.25)'};
                        border: ${forPrint ? '2px solid #000' : 'none'};
                        page-break-inside: avoid;
                    }
                    .ticket-header {
                        background: linear-gradient(135deg, #f5b342, #ffa01e);
                        color: #0a0f1e;
                        padding: 30px;
                        text-align: center;
                        position: relative;
                        overflow: hidden;
                    }
                    .ticket-header::before {
                        content: '🎬';
                        position: absolute;
                        top: -20px;
                        right: -20px;
                        font-size: 120px;
                        opacity: 0.1;
                        transform: rotate(15deg);
                    }
                    .ticket-header h1 {
                        font-size: 2.5rem;
                        margin-bottom: 10px;
                        font-weight: 800;
                    }
                    .ticket-header p {
                        font-size: 1rem;
                        opacity: 0.9;
                    }
                    .ticket-body {
                        padding: 30px;
                        background: white;
                    }
                    .ticket-row {
                        display: flex;
                        justify-content: space-between;
                        align-items: center;
                        padding: 15px 0;
                        border-bottom: 2px dashed #e0e0e0;
                    }
                    .ticket-row:last-child {
                        border-bottom: none;
                    }
                    .label {
                        color: #666;
                        font-weight: 500;
                        font-size: 0.95rem;
                        text-transform: uppercase;
                        letter-spacing: 0.5px;
                    }
                    .value {
                        font-weight: 700;
                        color: #0a0f1e;
                        font-size: 1.1rem;
                    }
                    .highlight {
                        color: #f5b342;
                        font-size: 1.5rem;
                        font-weight: 800;
                    }
                    .seats-container {
                        background: #f8f9fa;
                        padding: 15px;
                        border-radius: 12px;
                        margin: 10px 0;
                    }
                    .seat-badge {
                        display: inline-block;
                        background: #f5b342;
                        color: #0a0f1e;
                        padding: 5px 12px;
                        border-radius: 20px;
                        font-weight: 600;
                        margin: 3px;
                        font-size: 0.9rem;
                    }
                    .ticket-footer {
                        background: #f8f9fa;
                        padding: 20px;
                        text-align: center;
                        border-top: 2px dashed #e0e0e0;
                    }
                    .ticket-footer p {
                        color: #666;
                        margin: 5px 0;
                    }
                    .barcode {
                        font-family: monospace;
                        font-size: 2rem;
                        letter-spacing: 5px;
                        color: #333;
                        margin: 15px 0;
                        text-align: center;
                    }
                    @media print {
                        body { background: white; }
                        .ticket { box-shadow: none; border: 2px solid #000; }
                    }
                </style>
            </head>
            <body>
                <div class="ticket">
                    <div class="ticket-header">
                        <h1>🎬 CINEBOOK PRO</h1>
                        <p>Electronic Ticket • ${booking.id}</p>
                    </div>
                    
                    <div class="ticket-body">
                        <div class="ticket-row">
                            <span class="label">Booking ID</span>
                            <span class="value">${booking.id}</span>
                        </div>
                        
                        <div class="ticket-row">
                            <span class="label">Movie</span>
                            <span class="value">${booking.movieName}</span>
                        </div>
                        
                        <div class="ticket-row">
                            <span class="label">Show Time</span>
                            <span class="value">${booking.showTime}</span>
                        </div>
                        
                        <div class="ticket-row">
                            <span class="label">Location</span>
                            <span class="value">${booking.location}</span>
                        </div>
                        
                        <div class="ticket-row">
                            <span class="label">Date</span>
                            <span class="value">${currentDate}</span>
                        </div>
                        
                        <div class="ticket-row">
                            <span class="label">Seats</span>
                            <div class="value">
                                ${seatBadges}
                            </div>
                        </div>
                        
                        <div class="ticket-row">
                            <span class="label">Customer</span>
                            <span class="value">${booking.customerName}</span>
                        </div>
                        
                        <div class="ticket-row">
                            <span class="label">Price per Seat</span>
                            <span class="value">₹${booking.pricePerSeat}</span>
                        </div>
                        
                        <div class="ticket-row">
                            <span class="label">Number of Seats</span>
                            <span class="value">${booking.seatCount}</span>
                        </div>
                        
                        <div class="ticket-row">
                            <span class="label">Total Amount</span>
                            <span class="value highlight">₹${booking.amount}</span>
                        </div>
                        
                        <div class="barcode">
                            ███ ██ ███ ██ ███ ██ ███
                        </div>
                    </div>
                    
                    <div class="ticket-footer">
                        <p>Thank you for booking with CineBook Pro!</p>
                        <p style="font-size: 0.8rem;">Booking Time: ${currentDate} at ${currentTime}</p>
                        <p style="font-size: 0.8rem; margin-top: 10px;">Please show this ticket at the counter</p>
                    </div>
                </div>
            </body>
            </html>
        `;
    }

    // Public API
    return {
        generateSlip
    };
})();

// ========================================
// MODULE 6: ADMIN PORTAL (WITH USERNAME & PASSWORD)
// ========================================
const AdminModule = (function () {
    // DOM Elements
    const adminPortalBtn = document.getElementById('adminPortalBtn');
    const adminSection = document.getElementById('adminSection');
    const movieSection = document.getElementById('movieSection');
    const bookingSection = document.getElementById('bookingSection');
    const backFromAdminBtn = document.getElementById('backFromAdminBtn');
    const adminLoginForm = document.getElementById('adminLoginForm');
    const adminDashboard = document.getElementById('adminDashboard');
    const adminUsername = document.getElementById('adminUsername');
    const adminPassword = document.getElementById('adminPassword');
    const adminLoginBtn = document.getElementById('adminLoginBtn');
    const adminError = document.getElementById('adminError');
    const bookingsTableBody = document.getElementById('bookingsTableBody');
    const filterMovie = document.getElementById('filterMovie');
    const filterStatus = document.getElementById('filterStatus');
    const filterDate = document.getElementById('filterDate');
    const applyFiltersBtn = document.getElementById('applyFiltersBtn');
    const resetFiltersBtn = document.getElementById('resetFiltersBtn');

    // Stats elements
    const totalBookings = document.getElementById('totalBookings');
    const totalRevenue = document.getElementById('totalRevenue');
    const totalSeatsBooked = document.getElementById('totalSeatsBooked');

    // Admin credentials (in production, this should be server-side)
    const ADMIN_CREDENTIALS = [
        { username: 'admin', password: '12345', name: 'Super Admin' },
        { username: 'manager', password: 'manager123', name: 'Manager' },
        { username: 'john', password: 'john@123', name: 'John Doe' },
        { username: 'sarah', password: 'sarah@456', name: 'Sarah Smith' }
    ];

    // Track logged in user
    let currentAdmin = null;

    // Current filters
    let currentFilters = {
        movie: 'all',
        status: 'all',
        date: ''
    };

    /**
     * Initialize admin module
     */
    function init() {
        adminPortalBtn.addEventListener('click', openAdminPortal);
        backFromAdminBtn.addEventListener('click', closeAdminPortal);
        adminLoginBtn.addEventListener('click', handleAdminLogin);

        // Enter key for both fields
        adminUsername.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                adminPassword.focus();
            }
        });

        adminPassword.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') {
                handleAdminLogin();
            }
        });

        applyFiltersBtn.addEventListener('click', applyFilters);
        resetFiltersBtn.addEventListener('click', resetFilters);
    }

    /**
     * Open admin portal
     */
    function openAdminPortal() {
        movieSection.classList.add('hidden');
        bookingSection.classList.add('hidden');
        adminSection.classList.remove('hidden');

        // Reset login form
        adminLoginForm.classList.remove('hidden');
        adminDashboard.classList.add('hidden');
        adminUsername.value = '';
        adminPassword.value = '';
        adminError.textContent = '';
        currentAdmin = null;
    }

    /**
     * Close admin portal
     */
    function closeAdminPortal() {
        adminSection.classList.add('hidden');
        movieSection.classList.remove('hidden');
        bookingSection.classList.add('hidden');
    }

    /**
     * Handle admin login with username and password
     */
    function handleAdminLogin() {
        const username = adminUsername.value.trim();
        const password = adminPassword.value.trim();

        // Validation
        if (!username || !password) {
            adminError.textContent = 'Please enter both username and password';
            return;
        }

        // Check credentials
        const admin = ADMIN_CREDENTIALS.find(
            cred => cred.username === username && cred.password === password
        );

        if (admin) {
            // Successful login
            currentAdmin = admin;
            adminLoginForm.classList.add('hidden');
            adminDashboard.classList.remove('hidden');
            adminError.textContent = '';

            // Show welcome message with admin name
            showToast(`✅ Welcome ${admin.name}!`, 'success');

            // Load admin data
            loadAdminData();

            // Log login attempt (for security tracking)
            console.log(`✅ Admin login successful: ${username} at ${new Date().toLocaleString()}`);
        } else {
            // Failed login
            adminError.textContent = 'Invalid username or password. Please try again.';
            adminPassword.value = '';
            adminPassword.focus();

            // Log failed attempt
            console.warn(`❌ Failed login attempt: ${username} at ${new Date().toLocaleString()}`);

            showToast('❌ Invalid credentials', 'error');
        }
    }

    /**
     * Load admin dashboard data
     */
    function loadAdminData() {
        const bookings = SeatModule.getAllBookings();
        const movies = MovieModule.getAllMovies();

        // Update stats
        updateStats(bookings);

        // Populate movie filter
        populateMovieFilter(movies);

        // Load bookings table
        renderBookingsTable(bookings);

        // Add admin info to dashboard
        addAdminInfo();
    }

    /**
     * Add admin info to dashboard
     */
    function addAdminInfo() {
        const dashboardHeader = document.querySelector('.admin-header');
        if (dashboardHeader && currentAdmin) {
            // Check if info already exists
            let adminInfo = document.getElementById('adminInfo');
            if (!adminInfo) {
                adminInfo = document.createElement('div');
                adminInfo.id = 'adminInfo';
                adminInfo.className = 'admin-info';
                dashboardHeader.appendChild(adminInfo);
            }

            adminInfo.innerHTML = `
                <div class="admin-badge">
                    <i class="fas fa-user-shield"></i>
                    <span>${currentAdmin.name}</span>
                    <button class="btn-logout" id="adminLogoutBtn" title="Logout">
                        <i class="fas fa-sign-out-alt"></i>
                    </button>
                </div>
            `;

            // Add logout functionality
            document.getElementById('adminLogoutBtn').addEventListener('click', handleAdminLogout);
        }
    }

    /**
     * Handle admin logout
     */
    function handleAdminLogout() {
        currentAdmin = null;
        openAdminPortal(); // Go back to login screen
        showToast('👋 Logged out successfully');
    }

    /**
     * Update statistics
     */
    function updateStats(bookings) {
        // Total bookings
        totalBookings.textContent = bookings.length;

        // Total revenue
        const revenue = bookings.reduce((sum, booking) => sum + booking.amount, 0);
        totalRevenue.textContent = `₹${revenue}`;

        // Total seats booked
        const seats = bookings.reduce((sum, booking) => sum + booking.seatCount, 0);
        totalSeatsBooked.textContent = seats;

        // Total movies count
        const totalMoviesEl = document.getElementById('totalMovies');
        if (totalMoviesEl) {
            totalMoviesEl.textContent = MovieModule.getAllMovies().length;
        }
    }

    /**
     * Populate movie filter dropdown
     */
    function populateMovieFilter(movies) {
        filterMovie.innerHTML = '<option value="all">All Movies</option>';

        movies.forEach(movie => {
            const option = document.createElement('option');
            option.value = movie.id;
            option.textContent = movie.name;
            filterMovie.appendChild(option);
        });
    }

    /**
     * Render bookings table
     */
    function renderBookingsTable(bookings) {
        if (bookings.length === 0) {
            bookingsTableBody.innerHTML = `
                <tr>
                    <td colspan="9" style="text-align: center; padding: 40px;">
                        <i class="fas fa-ticket-alt fa-3x" style="color: #666; margin-bottom: 10px;"></i>
                        <p>No bookings found</p>
                    </td>
                </tr>
            `;
            return;
        }

        bookingsTableBody.innerHTML = '';

        // Sort bookings by timestamp (newest first)
        const sortedBookings = [...bookings].sort((a, b) =>
            new Date(b.timestamp) - new Date(a.timestamp)
        );

        sortedBookings.forEach(booking => {
            const row = document.createElement('tr');

            // Format date
            const bookingDate = formatDate(booking.timestamp);

            // Status badge class
            const statusClass = booking.status === 'confirmed' ? 'status-confirmed' : 'status-cancelled';

            row.innerHTML = `
                <td>${booking.id}</td>
                <td>${booking.movieName}</td>
                <td>${booking.showTime}</td>
                <td>${booking.customerName}</td>
                <td>${booking.seats}</td>
                <td>₹${booking.amount}</td>
                <td>${bookingDate}</td>
                <td><span class="status-badge ${statusClass}">${booking.status}</span></td>
                <td>
                    <button class="action-btn view-btn" data-id="${booking.id}" title="View Details">
                        <i class="fas fa-eye"></i>
                    </button>
                    <button class="action-btn approve-btn" data-id="${booking.id}" title="Approve Booking">
                        <i class="fas fa-check-circle"></i>
                    </button>
                    <button class="action-btn reject-btn" data-id="${booking.id}" title="Cancel Booking">
                        <i class="fas fa-times-circle"></i>
                    </button>
                </td>
            `;

            bookingsTableBody.appendChild(row);
        });

        // Add event listeners to action buttons
        addActionButtonListeners();
    }

    /**
     * Add action button listeners
     */
    function addActionButtonListeners() {
        // View buttons
        document.querySelectorAll('.view-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const bookingId = e.currentTarget.dataset.id;
                viewBookingDetails(bookingId);
            });
        });

        // Approve buttons
        document.querySelectorAll('.approve-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const bookingId = e.currentTarget.dataset.id;
                updateBookingStatus(bookingId, 'confirmed');
            });
        });

        // Reject buttons
        document.querySelectorAll('.reject-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const bookingId = e.currentTarget.dataset.id;
                updateBookingStatus(bookingId, 'cancelled');
            });
        });
    }

    /**
     * View booking details
     */
    function viewBookingDetails(bookingId) {
        const bookings = SeatModule.getAllBookings();
        const booking = bookings.find(b => b.id === bookingId);

        if (booking) {
            // Show details in a nice formatted way
            alert(`
══════════════════════════════
     BOOKING DETAILS
══════════════════════════════

ID: ${booking.id}
Movie: ${booking.movieName}
Show: ${booking.showTime}
══════════════════════════════
Customer: ${booking.customerName}
Email: ${booking.customerEmail}
Phone: ${booking.customerPhone}
══════════════════════════════
Seats: ${booking.seats}
Amount: ₹${booking.amount}
Status: ${booking.status.toUpperCase()}
Date: ${formatDate(booking.timestamp)}
══════════════════════════════
            `);
        }
    }

    /**
     * Update booking status
     */
    function updateBookingStatus(bookingId, newStatus) {
        const success = SeatModule.updateBookingStatus(bookingId, newStatus);

        if (success) {
            showToast(`✅ Booking ${newStatus} successfully!`);
            // Reload admin data
            loadAdminData();
        } else {
            showToast('❌ Failed to update booking', 'error');
        }
    }

    /**
     * Apply filters to bookings
     */
    function applyFilters() {
        currentFilters = {
            movie: filterMovie.value,
            status: filterStatus.value,
            date: filterDate.value
        };

        const bookings = SeatModule.getAllBookings();
        const filteredBookings = filterBookings(bookings, currentFilters);

        renderBookingsTable(filteredBookings);
        showToast('✅ Filters applied');
    }

    /**
     * Reset all filters
     */
    function resetFilters() {
        filterMovie.value = 'all';
        filterStatus.value = 'all';
        filterDate.value = '';

        currentFilters = {
            movie: 'all',
            status: 'all',
            date: ''
        };

        const bookings = SeatModule.getAllBookings();
        renderBookingsTable(bookings);
        showToast('✅ Filters reset');
    }

    /**
     * Filter bookings based on criteria
     */
    function filterBookings(bookings, filters) {
        return bookings.filter(booking => {
            // Filter by movie
            if (filters.movie !== 'all' && booking.movieId !== filters.movie) {
                return false;
            }

            // Filter by status
            if (filters.status !== 'all' && booking.status !== filters.status) {
                return false;
            }

            // Filter by date
            if (filters.date) {
                const bookingDate = new Date(booking.timestamp).toISOString().split('T')[0];
                if (bookingDate !== filters.date) {
                    return false;
                }
            }

            return true;
        });
    }

    // Public API
    return {
        init
    };
})();

// ========================================
// DSA DEMONSTRATION
// ========================================

/**
 * DSA Demonstration Class
 * Shows how all algorithms work (for learning purposes)
 */
class DSADemonstration {
    /**
     * 2D Array Operations (Seat Matrix)
     */
    static demonstrate2DArray() {
        console.log('\n📊 2D ARRAY DEMONSTRATION:');
        console.log('Creating 3x3 seat matrix:');

        const matrix = [
            ['available', 'available', 'booked'],
            ['available', 'selected', 'available'],
            ['booked', 'available', 'available']
        ];

        console.log('Matrix:');
        matrix.forEach((row, i) => {
            console.log(`Row ${i + 1}: ${row.join(' | ')}`);
        });

        // Find available seats in row 1
        const row1 = matrix[0];
        const availableInRow1 = row1.filter(seat => seat === 'available');
        console.log(`\nRow 1 has ${availableInRow1.length} available seats`);
    }

    /**
     * Stack Operations (Booking History)
     */
    static demonstrateStack() {
        console.log('\n📚 STACK DEMONSTRATION (LIFO):');
        const bookingStack = [];

        // Push operations
        console.log('Pushing bookings onto stack:');
        bookingStack.push({ id: 'BK001', movie: 'Dune' });
        console.log('  Pushed: BK001');
        bookingStack.push({ id: 'BK002', movie: 'Elemental' });
        console.log('  Pushed: BK002');
        bookingStack.push({ id: 'BK003', movie: 'Kung Fu Panda' });
        console.log('  Pushed: BK003');

        console.log('\nCurrent stack (top last):', bookingStack.map(b => b.id).join(' → '));

        // Pop operation
        const popped = bookingStack.pop();
        console.log(`\nPopped (LIFO): ${popped.id} - ${popped.movie}`);
        console.log('Stack after pop:', bookingStack.map(b => b.id).join(' → '));
    }

    /**
     * Searching Algorithm - Find consecutive available seats
     */
    static demonstrateSeatSearch() {
        console.log('\n🔍 SEARCH ALGORITHM DEMONSTRATION:');

        const seats = [
            ['available', 'available', 'booked', 'available', 'available'],
            ['booked', 'available', 'available', 'available', 'booked'],
            ['available', 'booked', 'available', 'available', 'available']
        ];

        function findConsecutive(seats, required = 2) {
            const results = [];

            for (let row = 0; row < seats.length; row++) {
                let count = 0;
                let start = -1;

                for (let col = 0; col < seats[row].length; col++) {
                    if (seats[row][col] === 'available') {
                        if (count === 0) start = col;
                        count++;

                        if (count >= required) {
                            results.push({
                                row: row + 1,
                                columns: `${start + 1}-${col + 1}`,
                                seats: count
                            });
                        }
                    } else {
                        count = 0;
                        start = -1;
                    }
                }
            }

            return results;
        }

        console.log('Searching for 2 consecutive seats:');
        const consecutive = findConsecutive(seats, 2);
        consecutive.forEach(result => {
            console.log(`  Row ${result.row}: Columns ${result.columns} (${result.seats} seats)`);
        });
    }

    /**
     * Unique ID Generation Algorithm
     */
    static demonstrateIdGeneration() {
        console.log('\n🆔 UNIQUE ID GENERATION:');

        function generateId() {
            const timestamp = Date.now().toString(36).toUpperCase();
            const random = Math.random().toString(36).substring(2, 6).toUpperCase();
            const counter = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
            return `BK${timestamp}${random}${counter}`;
        }

        console.log('Generated 3 unique booking IDs:');
        for (let i = 0; i < 3; i++) {
            console.log(`  ${generateId()}`);
        }
    }

    /**
     * Run all demonstrations
     */
    static runAll() {
        console.log('\n' + '='.repeat(50));
        console.log('🎯 DSA CONCEPTS DEMONSTRATION');
        console.log('='.repeat(50));

        this.demonstrate2DArray();
        this.demonstrateStack();
        this.demonstrateSeatSearch();
        this.demonstrateIdGeneration();

        console.log('\n' + '='.repeat(50));
        console.log('✅ All DSA concepts demonstrated');
        console.log('='.repeat(50) + '\n');
    }
}

// ========================================
// APPLICATION INITIALIZATION
// ========================================

/**
 * Initialize the entire application
 */
function initApp() {
    console.log('🚀 Initializing CineBook Pro Application...');

    // Initialize all modules
    LocationModule.init();
    MovieModule.init();
    PaymentModule.init();
    AdminModule.init();

    // Run DSA demonstrations (for learning/console)
    DSADemonstration.runAll();

    console.log('✅ Application initialized successfully!');
}

// Start the application when DOM is loaded
document.addEventListener('DOMContentLoaded', initApp);

// Export for debugging (optional)
window.app = {
    LocationModule,
    MovieModule,
    SeatModule,
    PaymentModule,
    BookingSlipModule,
    AdminModule,
    DSADemonstration
};


