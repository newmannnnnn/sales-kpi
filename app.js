import { parseCSV, exportToCSV } from './csv-parser.js';

// --- STATE MANAGEMENT ---
const state = {
    transactions: [],
    filteredTransactions: [],
    charts: {},
    filters: {
        dateRange: '30days',
        region: 'all',
        category: 'all',
        search: '',
        customStart: '',
        customEnd: ''
    },
    table: {
        currentPage: 1,
        pageSize: 8,
        sortBy: 'date',
        sortOrder: 'desc'
    },
    theme: 'dark',
    monthlyTarget: 60000 // default monthly revenue target
};

// --- DATA DEFINITIONS ---
const CATEGORIES = ['Software Licenses', 'Hardware Equipment', 'Professional Services', 'SaaS Subscriptions', 'Hardware Support'];
const REGIONS = ['North America', 'Europe', 'Asia Pacific', 'Latin America'];
const REPS = [
    { name: 'Sarah Jenkins', region: 'North America' },
    { name: 'Alex Thompson', region: 'North America' },
    { name: 'Mateo Rossi', region: 'Europe' },
    { name: 'Elena Petrov', region: 'Europe' },
    { name: 'Li Wei', region: 'Asia Pacific' },
    { name: 'Sofia Gomez', region: 'Latin America' }
];

// --- MOCK DATA GENERATOR ---
function generateMockData() {
    const data = [];
    const now = new Date();
    // Generate data for the last 12 months
    const startDate = new Date();
    startDate.setMonth(now.getMonth() - 12);

    const statuses = ['completed', 'completed', 'completed', 'completed', 'completed', 'pending', 'pending', 'cancelled'];

    let dateCursor = new Date(startDate);
    while (dateCursor <= now) {
        // Random number of transactions per day (0 to 4)
        const dailyCount = Math.floor(Math.random() * 4);
        for (let i = 0; i < dailyCount; i++) {
            const rep = REPS[Math.floor(Math.random() * REPS.length)];
            const category = CATEGORIES[Math.floor(Math.random() * CATEGORIES.length)];
            
            // Adjust amounts based on category to make it realistic
            let amount = 0;
            let qty = 1;
            if (category === 'Software Licenses') {
                qty = Math.floor(Math.random() * 5) + 1;
                amount = qty * (Math.floor(Math.random() * 800) + 400);
            } else if (category === 'Hardware Equipment') {
                qty = Math.floor(Math.random() * 3) + 1;
                amount = qty * (Math.floor(Math.random() * 1500) + 1000);
            } else if (category === 'Professional Services') {
                amount = Math.floor(Math.random() * 5000) + 1500;
            } else if (category === 'SaaS Subscriptions') {
                qty = Math.floor(Math.random() * 20) + 5;
                amount = qty * (Math.floor(Math.random() * 50) + 20);
            } else if (category === 'Hardware Support') {
                amount = Math.floor(Math.random() * 800) + 200;
            }

            const status = statuses[Math.floor(Math.random() * statuses.length)];
            const dateStr = dateCursor.toISOString().split('T')[0];
            const id = 'TRX-' + Math.floor(100000 + Math.random() * 900000);

            data.push({
                id,
                date: dateStr,
                amount,
                quantity: qty,
                category,
                region: rep.region,
                representative: rep.name,
                status
            });
        }
        dateCursor.setDate(dateCursor.getDate() + 1);
    }
    
    // Sort chronologically descending initially
    return data.sort((a, b) => new Date(b.date) - new Date(a.date));
}

// --- INITIALIZE APPLICATION ---
document.addEventListener('DOMContentLoaded', () => {
    // 1. Theme setup
    initTheme();

    // 2. Data load
    const savedData = localStorage.getItem('sales_dashboard_transactions');
    if (savedData) {
        state.transactions = JSON.parse(savedData);
    } else {
        state.transactions = generateMockData();
        saveToLocalStorage();
    }

    // 3. UI Bindings & Setup
    initSidebar();
    initFilters();
    initModals();
    initTableListeners();
    initSettingsListeners();
    
    // 4. Render initial view
    applyFilters();
    showToast('Dashboard initialized with demo data', 'success');

    // Create Hover Effect on KPI cards
    document.querySelectorAll('.kpi-card').forEach(card => {
        card.addEventListener('mousemove', e => {
            const rect = card.getBoundingClientRect();
            const x = e.clientX - rect.left;
            const y = e.clientY - rect.top;
            card.style.setProperty('--x', `${x}px`);
            card.style.setProperty('--y', `${y}px`);
        });
    });
});

// --- LOCAL STORAGE HELPERS ---
function saveToLocalStorage() {
    localStorage.setItem('sales_dashboard_transactions', JSON.stringify(state.transactions));
}

// --- THEME SETUP ---
function initTheme() {
    const savedTheme = localStorage.getItem('sales_dashboard_theme') || 'dark';
    setTheme(savedTheme);

    const themeToggle = document.getElementById('theme-toggle');
    if (themeToggle) {
        themeToggle.addEventListener('click', () => {
            const newTheme = state.theme === 'dark' ? 'light' : 'dark';
            setTheme(newTheme);
            showToast(`Switched to ${newTheme} mode`, 'success');
        });
    }
}

function setTheme(theme) {
    state.theme = theme;
    document.body.setAttribute('data-theme', theme);
    localStorage.setItem('sales_dashboard_theme', theme);
    
    const themeIcon = document.querySelector('#theme-toggle i');
    if (themeIcon) {
        themeIcon.className = theme === 'dark' ? 'lucide-sun' : 'lucide-moon';
        // Re-init lucide icons for safety
        if (window.lucide) window.lucide.createIcons();
    }

    // Update charts if they exist
    updateChartThemes();
}

function getChartColors() {
    const isDark = state.theme === 'dark';
    return {
        gridColor: isDark ? 'rgba(255, 255, 255, 0.08)' : 'rgba(0, 0, 0, 0.06)',
        textColor: isDark ? '#9ca3af' : '#475569',
        cardBg: isDark ? '#14172a' : '#ffffff',
        primary: '#6366f1',
        secondary: '#06b6d4',
        success: '#10b981',
        warning: '#f59e0b',
        danger: '#f43f5e',
        gradientStart: isDark ? 'rgba(99, 102, 241, 0.3)' : 'rgba(99, 102, 241, 0.15)',
        gradientEnd: 'rgba(99, 102, 241, 0)'
    };
}

// --- SIDEBAR PAGE ROUTING ---
function initSidebar() {
    const navItems = document.querySelectorAll('.nav-item[data-section]');
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const sectionId = item.getAttribute('data-section');
            
            // Toggle sidebar active class
            navItems.forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');

            // Show target section
            document.querySelectorAll('.dashboard-section').forEach(section => {
                section.classList.remove('active');
            });
            const targetSection = document.getElementById(sectionId);
            if (targetSection) {
                targetSection.classList.add('active');
            }

            // Close mobile sidebar if open
            document.querySelector('.sidebar').classList.remove('mobile-active');

            // Render section specific assets
            if (sectionId === 'team-section') {
                renderTeamSection();
            } else if (sectionId === 'transactions-section') {
                // Sync search/filters if navigating
                document.getElementById('table-search').value = state.filters.search;
                renderTable();
            }
        });
    });
}

// --- FILTER HANDLING ---
function initFilters() {
    const dateSelect = document.getElementById('filter-date');
    const regionSelect = document.getElementById('filter-region');
    const categorySelect = document.getElementById('filter-category');
    
    // Custom dates DOM
    const customDateContainer = document.getElementById('custom-date-container');
    const customStartInput = document.getElementById('custom-start-date');
    const customEndInput = document.getElementById('custom-end-date');

    // Populate category dropdowns
    CATEGORIES.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat;
        option.textContent = cat;
        categorySelect.appendChild(option);
    });

    dateSelect.addEventListener('change', (e) => {
        state.filters.dateRange = e.target.value;
        if (e.target.value === 'custom') {
            customDateContainer.style.display = 'flex';
        } else {
            customDateContainer.style.display = 'none';
            applyFilters();
        }
    });

    customStartInput.addEventListener('change', () => {
        state.filters.customStart = customStartInput.value;
        if (state.filters.customEnd) applyFilters();
    });

    customEndInput.addEventListener('change', () => {
        state.filters.customEnd = customEndInput.value;
        if (state.filters.customStart) applyFilters();
    });

    regionSelect.addEventListener('change', (e) => {
        state.filters.region = e.target.value;
        applyFilters();
    });

    categorySelect.addEventListener('change', (e) => {
        state.filters.category = e.target.value;
        applyFilters();
    });
}

function applyFilters() {
    const filters = state.filters;
    const now = new Date();
    
    state.filteredTransactions = state.transactions.filter(t => {
        // 1. Region Filter
        if (filters.region !== 'all' && t.region !== filters.region) return false;

        // 2. Category Filter
        if (filters.category !== 'all' && t.category !== filters.category) return false;

        // 3. Search Filter (General)
        if (filters.search) {
            const query = filters.search.toLowerCase();
            const matchesSearch = t.representative.toLowerCase().includes(query) ||
                                  t.category.toLowerCase().includes(query) ||
                                  t.id.toLowerCase().includes(query) ||
                                  t.region.toLowerCase().includes(query);
            if (!matchesSearch) return false;
        }

        // 4. Date Range Filter
        const txDate = new Date(t.date);
        
        switch (filters.dateRange) {
            case 'today':
                const todayStr = now.toISOString().split('T')[0];
                return t.date === todayStr;
            case '7days':
                const sevenDaysAgo = new Date();
                sevenDaysAgo.setDate(now.getDate() - 7);
                return txDate >= sevenDaysAgo && txDate <= now;
            case '30days':
                const thirtyDaysAgo = new Date();
                thirtyDaysAgo.setDate(now.getDate() - 30);
                return txDate >= thirtyDaysAgo && txDate <= now;
            case '12months':
                const twelveMonthsAgo = new Date();
                twelveMonthsAgo.setMonth(now.getMonth() - 12);
                return txDate >= twelveMonthsAgo && txDate <= now;
            case 'ytd':
                const startOfYear = new Date(now.getFullYear(), 0, 1);
                return txDate >= startOfYear && txDate <= now;
            case 'custom':
                if (filters.customStart && filters.customEnd) {
                    const start = new Date(filters.customStart);
                    const end = new Date(filters.customEnd);
                    // Include end date fully
                    end.setHours(23, 59, 59, 999);
                    return txDate >= start && txDate <= end;
                }
                return true;
            default:
                return true;
        }
    });

    state.table.currentPage = 1; // Reset to page 1 on filter
    
    // Refresh calculations and charts
    calculateKPIs();
    renderCharts();
    renderTable();
}

// --- KPI CALCULATIONS ---
function calculateKPIs() {
    const txs = state.filteredTransactions;
    const completedTxs = txs.filter(t => t.status === 'completed');
    
    // 1. Total Sales (Revenue)
    const totalSales = completedTxs.reduce((sum, t) => sum + t.amount, 0);
    document.getElementById('kpi-sales-value').textContent = formatCurrency(totalSales);

    // Calculate dynamic comparison logic (vs previous period)
    const trendSales = calculateTrend(completedTxs, 'amount');
    const salesTrendEl = document.getElementById('kpi-sales-trend');
    salesTrendEl.className = `kpi-trend ${trendSales.isUp ? 'trend-up' : 'trend-down'}`;
    salesTrendEl.innerHTML = `<i class="${trendSales.isUp ? 'lucide-arrow-up-right' : 'lucide-arrow-down-right'}"></i> ${trendSales.percentage}%`;
    document.getElementById('kpi-sales-comp').textContent = `vs prev ${state.filters.dateRange === 'ytd' ? 'year' : 'period'}`;

    // 2. Sales Target Progress
    // Dynamic target depending on date range
    let target = state.monthlyTarget;
    if (state.filters.dateRange === '7days') target = state.monthlyTarget * (7 / 30);
    else if (state.filters.dateRange === 'today') target = state.monthlyTarget * (1 / 30);
    else if (state.filters.dateRange === '12months') target = state.monthlyTarget * 12;
    else if (state.filters.dateRange === 'ytd') {
        const now = new Date();
        const currentMonth = now.getMonth() + 1; // 1-12
        target = state.monthlyTarget * currentMonth;
    } else if (state.filters.dateRange === 'custom' && state.filters.customStart && state.filters.customEnd) {
        const start = new Date(state.filters.customStart);
        const end = new Date(state.filters.customEnd);
        const diffTime = Math.abs(end - start);
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) || 1;
        target = state.monthlyTarget * (diffDays / 30);
    }
    
    const targetProgress = Math.min((totalSales / target) * 100, 100);
    document.getElementById('kpi-target-value').textContent = `${Math.round(targetProgress)}%`;
    document.getElementById('kpi-target-fill').style.width = `${targetProgress}%`;
    document.getElementById('kpi-target-lbl').textContent = `Target: ${formatCurrency(target)}`;

    // 3. Transactions / Deals
    const totalDeals = txs.length;
    document.getElementById('kpi-deals-value').textContent = totalDeals.toLocaleString();
    const trendDeals = calculateTrend(txs, 'count');
    const dealsTrendEl = document.getElementById('kpi-deals-trend');
    dealsTrendEl.className = `kpi-trend ${trendDeals.isUp ? 'trend-up' : 'trend-down'}`;
    dealsTrendEl.innerHTML = `<i class="${trendDeals.isUp ? 'lucide-arrow-up-right' : 'lucide-arrow-down-right'}"></i> ${trendDeals.percentage}%`;

    // 4. Average Order Value (AOV)
    const aov = totalDeals > 0 ? (totalSales / completedTxs.length || 0) : 0;
    document.getElementById('kpi-aov-value').textContent = formatCurrency(aov);
    const trendAov = calculateTrend(completedTxs, 'aov');
    const aovTrendEl = document.getElementById('kpi-aov-trend');
    aovTrendEl.className = `kpi-trend ${trendAov.isUp ? 'trend-up' : 'trend-down'}`;
    aovTrendEl.innerHTML = `<i class="${trendAov.isUp ? 'lucide-arrow-up-right' : 'lucide-arrow-down-right'}"></i> ${trendAov.percentage}%`;

    // Re-initialize icons in cards
    if (window.lucide) window.lucide.createIcons();
}

/**
 * Calculates growth percentage compared to the previous matching date window
 */
function calculateTrend(data, metric) {
    // Basic calculation model
    // To make it dynamic and realistic, we take the 1st half of the date range and 2nd half
    // or just calculate based on transaction date bounds
    if (data.length < 2) return { percentage: 0, isUp: true };
    
    // Sort ascending to partition
    const sorted = [...data].sort((a, b) => new Date(a.date) - new Date(b.date));
    const midpoint = Math.floor(sorted.length / 2);
    const firstHalf = sorted.slice(0, midpoint);
    const secondHalf = sorted.slice(midpoint);

    let val1 = 0;
    let val2 = 0;

    if (metric === 'amount') {
        val1 = firstHalf.reduce((sum, t) => sum + t.amount, 0);
        val2 = secondHalf.reduce((sum, t) => sum + t.amount, 0);
    } else if (metric === 'count') {
        val1 = firstHalf.length;
        val2 = secondHalf.length;
    } else if (metric === 'aov') {
        const sales1 = firstHalf.reduce((sum, t) => sum + t.amount, 0);
        const sales2 = secondHalf.reduce((sum, t) => sum + t.amount, 0);
        val1 = firstHalf.length > 0 ? sales1 / firstHalf.length : 0;
        val2 = secondHalf.length > 0 ? sales2 / secondHalf.length : 0;
    }

    if (val1 === 0) return { percentage: val2 > 0 ? 100 : 0, isUp: true };
    
    const diff = val2 - val1;
    const percentage = Math.round((diff / val1) * 100);
    return {
        percentage: Math.abs(percentage),
        isUp: percentage >= 0
    };
}

// --- CHART RENDER ENGINE ---
function renderCharts() {
    const colors = getChartColors();
    const completedTxs = state.filteredTransactions.filter(t => t.status === 'completed');

    // --- 1. REVENUE TREND (Line/Area Chart) ---
    const trendCtx = document.getElementById('chart-revenue-trend')?.getContext('2d');
    if (trendCtx) {
        // Group by Date or Month based on filter
        let groupedData = {};
        
        if (state.filters.dateRange === '12months' || state.filters.dateRange === 'ytd') {
            // Group by Month (YYYY-MM)
            completedTxs.forEach(t => {
                const month = t.date.substring(0, 7); // '2026-06'
                groupedData[month] = (groupedData[month] || 0) + t.amount;
            });
        } else {
            // Group by Day (YYYY-MM-DD)
            completedTxs.forEach(t => {
                groupedData[t.date] = (groupedData[t.date] || 0) + t.amount;
            });
        }

        // Sort keys chronologically
        const labels = Object.keys(groupedData).sort();
        const dataValues = labels.map(lbl => groupedData[lbl]);

        // Formatting labels for nice display
        const displayLabels = labels.map(lbl => {
            if (lbl.length === 7) {
                const d = new Date(lbl + '-02'); // Offset to avoid timezone shift
                return d.toLocaleDateString(undefined, { month: 'short', year: '2-digit' });
            }
            const d = new Date(lbl);
            return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
        });

        // Dynamic targets line for chart
        // Rolling average or fractional target line
        const targetValue = state.monthlyTarget;
        const targetValues = labels.map(() => {
            if (state.filters.dateRange === '12months' || state.filters.dateRange === 'ytd') {
                return targetValue;
            }
            return targetValue / 30; // Daily target line
        });

        if (state.charts.trend) state.charts.trend.destroy();

        // Gradient for line fill
        const gradient = trendCtx.createLinearGradient(0, 0, 0, 300);
        gradient.addColorStop(0, colors.gradientStart);
        gradient.addColorStop(1, colors.gradientEnd);

        state.charts.trend = new Chart(trendCtx, {
            type: 'line',
            data: {
                labels: displayLabels,
                datasets: [
                    {
                        label: 'Actual Revenue',
                        data: dataValues,
                        borderColor: colors.primary,
                        backgroundColor: gradient,
                        fill: true,
                        tension: 0.35,
                        borderWidth: 3,
                        pointBackgroundColor: colors.primary,
                        pointBorderColor: 'transparent',
                        pointHoverRadius: 6,
                        pointRadius: displayLabels.length > 20 ? 0 : 4
                    },
                    {
                        label: 'Target Goal',
                        data: targetValues,
                        borderColor: colors.secondary,
                        borderDash: [5, 5],
                        borderWidth: 1.5,
                        fill: false,
                        pointRadius: 0
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'top',
                        labels: { color: colors.textColor, font: { family: 'Plus Jakarta Sans', weight: '600' } }
                    },
                    tooltip: {
                        padding: 12,
                        callbacks: {
                            label: function(context) {
                                return ` ${context.dataset.label}: ${formatCurrency(context.parsed.y)}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { display: false },
                        ticks: { color: colors.textColor, font: { family: 'Plus Jakarta Sans' } }
                    },
                    y: {
                        grid: { color: colors.gridColor },
                        ticks: {
                            color: colors.textColor,
                            font: { family: 'Plus Jakarta Sans' },
                            callback: value => formatCurrencyShort(value)
                        }
                    }
                }
            }
        });
    }

    // --- 2. SALES BY CATEGORY (Doughnut Chart) ---
    const categoryCtx = document.getElementById('chart-sales-category')?.getContext('2d');
    if (categoryCtx) {
        const categoryTotals = {};
        CATEGORIES.forEach(c => categoryTotals[c] = 0);
        
        completedTxs.forEach(t => {
            if (categoryTotals[t.category] !== undefined) {
                categoryTotals[t.category] += t.amount;
            }
        });

        const labels = Object.keys(categoryTotals);
        const dataValues = labels.map(lbl => categoryTotals[lbl]);

        if (state.charts.category) state.charts.category.destroy();

        state.charts.category = new Chart(categoryCtx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: dataValues,
                    backgroundColor: [
                        colors.primary,
                        colors.secondary,
                        colors.success,
                        colors.warning,
                        colors.danger
                    ],
                    borderWidth: state.theme === 'dark' ? 3 : 1.5,
                    borderColor: colors.cardBg,
                    hoverOffset: 8
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'right',
                        labels: {
                            color: colors.textColor,
                            font: { family: 'Plus Jakarta Sans', weight: '600', size: 11 },
                            padding: 15,
                            boxWidth: 12
                        }
                    },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                const percentage = total > 0 ? Math.round((context.parsed / total) * 100) : 0;
                                return ` ${context.label}: ${formatCurrency(context.parsed)} (${percentage}%)`;
                            }
                        }
                    }
                },
                cutout: '72%'
            }
        });
    }

    // --- 3. SALES PIPELINE FUNNEL (Horizontal Bar Chart representation) ---
    const funnelCtx = document.getElementById('chart-sales-funnel')?.getContext('2d');
    if (funnelCtx) {
        // Represent stages calculated from overall state transactions
        // Stage 1: Leads Generated (Estimated based on total transaction count * multiplier)
        // Stage 2: Contacted / Qualified (Estimated at 75% of leads)
        // Stage 3: Proposal / Quote (Estimated at 50% of leads)
        // Stage 4: Negotiation (Estimated at 35% of leads)
        // Stage 5: Won (Equal to completed transactions count)
        const wonCount = completedTxs.length;
        const pendingCount = state.filteredTransactions.filter(t => t.status === 'pending').length;
        
        // Build values
        const stages = ['Leads Generated', 'Contacted / Qualified', 'Proposal Sent', 'In Negotiation', 'Deals Won'];
        
        // Formulate a beautiful progression
        const pipelineWon = wonCount;
        const pipelineNeg = wonCount + pendingCount;
        const pipelineProp = Math.round(pipelineNeg * 1.4);
        const pipelineQual = Math.round(pipelineProp * 1.3);
        const pipelineLead = Math.round(pipelineQual * 1.25);
        
        const dataValues = [pipelineLead, pipelineQual, pipelineProp, pipelineNeg, pipelineWon];

        if (state.charts.funnel) state.charts.funnel.destroy();

        state.charts.funnel = new Chart(funnelCtx, {
            type: 'bar',
            data: {
                labels: stages,
                datasets: [{
                    label: 'Deals/Leads Count',
                    data: dataValues,
                    backgroundColor: [
                        'rgba(99, 102, 241, 0.2)',
                        'rgba(99, 102, 241, 0.4)',
                        'rgba(99, 102, 241, 0.6)',
                        'rgba(99, 102, 241, 0.8)',
                        colors.primary
                    ],
                    borderColor: colors.primary,
                    borderWidth: 1.5,
                    borderRadius: varBorderRadius(8)
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return ` ${context.label}: ${context.parsed.x} volume`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { color: colors.gridColor },
                        ticks: { color: colors.textColor }
                    },
                    y: {
                        grid: { display: false },
                        ticks: { color: colors.textColor, font: { weight: '600' } }
                    }
                }
            }
        });
    }

    // --- 4. TOP REPRESENTATIVES (Horizontal Bar Chart) ---
    const repCtx = document.getElementById('chart-sales-rep')?.getContext('2d');
    if (repCtx) {
        const repTotals = {};
        REPS.forEach(r => repTotals[r.name] = 0);

        completedTxs.forEach(t => {
            if (repTotals[t.representative] !== undefined) {
                repTotals[t.representative] += t.amount;
            }
        });

        // Sort reps by revenue amount descending
        const sortedReps = Object.keys(repTotals).sort((a, b) => repTotals[b] - repTotals[a]);
        const dataValues = sortedReps.map(r => repTotals[r]);

        if (state.charts.reps) state.charts.reps.destroy();

        state.charts.reps = new Chart(repCtx, {
            type: 'bar',
            data: {
                labels: sortedReps,
                datasets: [{
                    label: 'Revenue Generated',
                    data: dataValues,
                    backgroundColor: colors.secondary,
                    borderRadius: varBorderRadius(6)
                }]
            },
            options: {
                indexAxis: 'y',
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: {
                            label: function(context) {
                                return ` ${context.label}: ${formatCurrency(context.parsed.x)}`;
                            }
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { color: colors.gridColor },
                        ticks: {
                            color: colors.textColor,
                            callback: value => formatCurrencyShort(value)
                        }
                    },
                    y: {
                        grid: { display: false },
                        ticks: { color: colors.textColor, font: { weight: '600' } }
                    }
                }
            }
        });
    }
}

function varBorderRadius(val) {
    return { topLeft: val, topRight: val, bottomLeft: val, bottomRight: val };
}

function updateChartThemes() {
    if (Object.keys(state.charts).length > 0) {
        renderCharts();
    }
}

// --- DATA TABLE RENDER & PAGINATION ---
function renderTable() {
    const tbody = document.querySelector('.custom-table tbody');
    if (!tbody) return;

    // Apply Sorting
    const sorted = [...state.filteredTransactions].sort((a, b) => {
        let valA = a[state.table.sortBy];
        let valB = b[state.table.sortBy];

        if (state.table.sortBy === 'amount' || state.table.sortBy === 'quantity') {
            valA = parseFloat(valA);
            valB = parseFloat(valB);
        } else if (state.table.sortBy === 'date') {
            valA = new Date(valA);
            valB = new Date(valB);
        } else {
            valA = valA.toString().toLowerCase();
            valB = valB.toString().toLowerCase();
        }

        if (valA < valB) return state.table.sortOrder === 'asc' ? -1 : 1;
        if (valA > valB) return state.table.sortOrder === 'asc' ? 1 : -1;
        return 0;
    });

    // Pagination
    const totalItems = sorted.length;
    const totalPages = Math.ceil(totalItems / state.table.pageSize) || 1;
    
    // Safety check on currentPage
    if (state.table.currentPage > totalPages) {
        state.table.currentPage = totalPages;
    }

    const startIndex = (state.table.currentPage - 1) * state.table.pageSize;
    const endIndex = Math.min(startIndex + state.table.pageSize, totalItems);
    const paginated = sorted.slice(startIndex, endIndex);

    // Build Table Rows HTML
    tbody.innerHTML = '';
    
    if (paginated.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="7" style="text-align: center; color: var(--text-muted); padding: 40px 0;">
                    No transactions matching criteria
                </td>
            </tr>
        `;
    } else {
        paginated.forEach(t => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="font-weight: 600; color: var(--color-primary);">${t.id}</td>
                <td>${formatTableDate(t.date)}</td>
                <td>${t.representative}</td>
                <td>${t.category}</td>
                <td>${t.region}</td>
                <td style="font-weight: 700;">${formatCurrency(t.amount)}</td>
                <td><span class="badge badge-${t.status}">${t.status}</span></td>
            `;
            tbody.appendChild(tr);
        });
    }

    // Update pagination labels & buttons
    document.getElementById('table-info').textContent = totalItems > 0 
        ? `Showing ${startIndex + 1} to ${endIndex} of ${totalItems} entries` 
        : 'Showing 0 to 0 of 0 entries';

    const prevBtn = document.getElementById('table-prev');
    const nextBtn = document.getElementById('table-next');
    
    prevBtn.disabled = state.table.currentPage === 1;
    nextBtn.disabled = state.table.currentPage === totalPages || totalItems === 0;

    // Update Sorting Headers Icon states
    document.querySelectorAll('.custom-table th[data-sort]').forEach(th => {
        const field = th.getAttribute('data-sort');
        const icon = th.querySelector('i');
        if (icon) {
            if (field === state.table.sortBy) {
                icon.className = state.table.sortOrder === 'asc' ? 'lucide-arrow-up' : 'lucide-arrow-down';
                icon.style.opacity = '1';
            } else {
                icon.className = 'lucide-chevrons-up-down';
                icon.style.opacity = '0.3';
            }
        }
    });

    if (window.lucide) window.lucide.createIcons();
}

function initTableListeners() {
    // Page switches
    document.getElementById('table-prev').addEventListener('click', () => {
        if (state.table.currentPage > 1) {
            state.table.currentPage--;
            renderTable();
        }
    });

    document.getElementById('table-next').addEventListener('click', () => {
        state.table.currentPage++;
        renderTable();
    });

    // Search bar input
    const searchInput = document.getElementById('table-search');
    searchInput.addEventListener('input', (e) => {
        state.filters.search = e.target.value;
        applyFilters();
    });

    // Header Sorting
    document.querySelectorAll('.custom-table th[data-sort]').forEach(th => {
        th.addEventListener('click', () => {
            const field = th.getAttribute('data-sort');
            if (state.table.sortBy === field) {
                state.table.sortOrder = state.table.sortOrder === 'asc' ? 'desc' : 'asc';
            } else {
                state.table.sortBy = field;
                state.table.sortOrder = 'asc';
            }
            renderTable();
        });
    });

    // Export CSV Trigger
    document.getElementById('btn-export-csv')?.addEventListener('click', () => {
        exportToCSV(state.filteredTransactions, `sales_report_${state.filters.dateRange}.csv`);
        showToast('CSV export downloaded successfully', 'success');
    });
}

// --- TEAM SECTION RENDER ---
function renderTeamSection() {
    const grid = document.getElementById('team-grid-container');
    if (!grid) return;

    grid.innerHTML = '';
    
    REPS.forEach((rep, index) => {
        // Calculate rep individual KPIs from completed transactions
        const repTxs = state.transactions.filter(t => t.representative === rep.name && t.status === 'completed');
        const totalSales = repTxs.reduce((sum, t) => sum + t.amount, 0);
        const dealsCount = repTxs.length;

        // Custom avatar gradient base
        const colors = [
            'linear-gradient(135deg, #6366f1, #06b6d4)',
            'linear-gradient(135deg, #ec4899, #8b5cf6)',
            'linear-gradient(135deg, #10b981, #3b82f6)',
            'linear-gradient(135deg, #f59e0b, #e11d48)',
            'linear-gradient(135deg, #84cc16, #10b981)',
            'linear-gradient(135deg, #06b6d4, #3b82f6)'
        ];
        const gradient = colors[index % colors.length];

        const initials = rep.name.split(' ').map(n => n[0]).join('');

        const card = document.createElement('div');
        card.className = 'team-card';
        card.innerHTML = `
            <div class="team-avatar" style="background: ${gradient};">${initials}</div>
            <div class="team-name">${rep.name}</div>
            <div class="team-region">${rep.region}</div>
            <div class="team-stats">
                <div>
                    <div class="team-stat-val">${formatCurrency(totalSales)}</div>
                    <div class="team-stat-lbl">Revenue</div>
                </div>
                <div>
                    <div class="team-stat-val">${dealsCount}</div>
                    <div class="team-stat-lbl">Deals Closed</div>
                </div>
            </div>
        `;
        grid.appendChild(card);
    });
}

// --- SETTINGS CONFIG ---
function initSettingsListeners() {
    const targetInput = document.getElementById('settings-target-input');
    if (targetInput) {
        targetInput.value = state.monthlyTarget;
        targetInput.addEventListener('change', (e) => {
            const val = parseFloat(e.target.value) || 0;
            if (val > 0) {
                state.monthlyTarget = val;
                applyFilters();
                showToast(`Monthly sales target updated to ${formatCurrency(val)}`, 'success');
            }
        });
    }

    // Demo data generator reset trigger
    document.getElementById('btn-reset-demo')?.addEventListener('click', () => {
        if (confirm('Are you sure you want to regenerate all dashboard data back to initial default values? Any custom uploads/transactions will be lost.')) {
            state.transactions = generateMockData();
            saveToLocalStorage();
            applyFilters();
            showToast('All transaction metrics restored to demo defaults', 'success');
        }
    });
}

// --- MODALS ENGINE ---
function initModals() {
    // 1. ADD TRANSACTION MODAL
    const openAddBtn = document.getElementById('btn-open-add-modal');
    const addOverlay = document.getElementById('modal-add-transaction');
    const closeAddBtn = addOverlay.querySelector('.modal-close');
    const cancelAddBtn = document.getElementById('add-tx-cancel');
    const formAdd = document.getElementById('form-add-transaction');

    // Populate Category & Rep Options dynamically
    const categorySelect = document.getElementById('add-tx-category');
    CATEGORIES.forEach(c => {
        const opt = document.createElement('option');
        opt.value = c;
        opt.textContent = c;
        categorySelect.appendChild(opt);
    });

    const repSelect = document.getElementById('add-tx-rep');
    REPS.forEach(r => {
        const opt = document.createElement('option');
        opt.value = r.name;
        opt.textContent = r.name;
        repSelect.appendChild(opt);
    });

    // Bind triggers
    const toggleAddModal = (show) => {
        addOverlay.classList.toggle('active', show);
        if (show) {
            // Preset date to today
            document.getElementById('add-tx-date').value = new Date().toISOString().split('T')[0];
            formAdd.reset();
        }
    };

    openAddBtn?.addEventListener('click', () => toggleAddModal(true));
    closeAddBtn?.addEventListener('click', () => toggleAddModal(false));
    cancelAddBtn?.addEventListener('click', () => toggleAddModal(false));

    // Handle form submit
    formAdd?.addEventListener('submit', (e) => {
        e.preventDefault();
        
        const repName = repSelect.value;
        const repInfo = REPS.find(r => r.name === repName) || { region: 'Global' };

        const newTx = {
            id: 'TRX-' + Math.floor(100000 + Math.random() * 900000),
            date: document.getElementById('add-tx-date').value,
            representative: repName,
            category: categorySelect.value,
            region: repInfo.region,
            amount: parseFloat(document.getElementById('add-tx-amount').value) || 0,
            quantity: parseInt(document.getElementById('add-tx-qty').value) || 1,
            status: document.getElementById('add-tx-status').value
        };

        // Insert at start
        state.transactions.unshift(newTx);
        saveToLocalStorage();
        applyFilters();
        toggleAddModal(false);
        showToast(`Transaction ${newTx.id} added successfully`, 'success');
    });

    // 2. CSV UPLOAD MODAL
    const openUploadBtn = document.getElementById('btn-open-upload-modal');
    const uploadOverlay = document.getElementById('modal-upload-csv');
    const closeUploadBtn = uploadOverlay.querySelector('.modal-close');
    const cancelUploadBtn = document.getElementById('upload-csv-cancel');
    const fileInput = document.getElementById('csv-file-input');
    const btnSubmitUpload = document.getElementById('btn-upload-submit');

    const toggleUploadModal = (show) => {
        uploadOverlay.classList.toggle('active', show);
        if (!show) {
            fileInput.value = '';
        }
    };

    openUploadBtn?.addEventListener('click', () => toggleUploadModal(true));
    closeUploadBtn?.addEventListener('click', () => toggleUploadModal(false));
    cancelUploadBtn?.addEventListener('click', () => toggleUploadModal(false));

    btnSubmitUpload?.addEventListener('click', () => {
        const file = fileInput.files[0];
        if (!file) {
            showToast('Please select a valid CSV file first', 'error');
            return;
        }

        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const text = e.target.result;
                const parsedData = parseCSV(text);
                if (parsedData.length === 0) {
                    showToast('Invalid CSV format. Check column headers.', 'error');
                    return;
                }

                // Merge or overwrite? Let's prepend them
                state.transactions = [...parsedData, ...state.transactions];
                saveToLocalStorage();
                applyFilters();
                toggleUploadModal(false);
                showToast(`Successfully imported ${parsedData.length} records from CSV`, 'success');
            } catch (err) {
                console.error(err);
                showToast('An error occurred while parsing the CSV file.', 'error');
            }
        };
        reader.readAsText(file);
    });
}

// --- UTILITY FORMATTERS ---
function formatCurrency(val) {
    return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: 'USD',
        maximumFractionDigits: 0
    }).format(val);
}

function formatCurrencyShort(val) {
    if (val >= 1e6) return '$' + (val / 1e6).toFixed(1) + 'M';
    if (val >= 1e3) return '$' + (val / 1e3).toFixed(0) + 'K';
    return '$' + val;
}

function formatTableDate(dateStr) {
    const d = new Date(dateStr + '-02'); // Offset to avoid timezone shift
    return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

// --- TOAST NOTIFICATIONS ---
function showToast(message, type = 'success') {
    const container = document.getElementById('toast-container');
    if (!container) return;

    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    
    let iconClass = 'lucide-info';
    if (type === 'success') iconClass = 'lucide-check-circle-2';
    else if (type === 'error') iconClass = 'lucide-alert-circle';
    else if (type === 'warning') iconClass = 'lucide-alert-triangle';

    toast.innerHTML = `
        <i class="${iconClass} toast-icon"></i>
        <div class="toast-message">${message}</div>
    `;

    container.appendChild(toast);
    
    if (window.lucide) window.lucide.createIcons();

    // Auto-remove toast after 4s
    setTimeout(() => {
        toast.style.animation = 'fadeOut 0.3s forwards';
        setTimeout(() => {
            toast.remove();
        }, 300);
    }, 4000);
}
