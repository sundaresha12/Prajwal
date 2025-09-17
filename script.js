// AI Energy Optimizer - Main JavaScript File

class EnergyOptimizer {
    constructor() {
        this.appliances = [];
        this.billData = {};
        this.weatherData = {};
        this.recommendations = [];
        this.charts = {};
        this.peakHours = { start: 16, end: 20 }; // 4 PM - 8 PM
        this.offPeakHours = { start: 22, end: 6 }; // 10 PM - 6 AM
        this.session = { isLoggedIn: false, phone: null };
        
        this.init();
    }

    init() {
        this.setupEventListeners();
        // Load persisted data if present; otherwise seed with samples
        if (!this.loadFromStorage()) {
            this.loadSampleData();
        }
        // Populate forms with any existing data
        this.populateFormsFromState();
        this.initializeCharts();
        this.updateDashboard();
        this.generateRecommendations();
        this.applyAuthGate();
    }

    setupEventListeners() {
        // Tab navigation
        document.querySelectorAll('.nav-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                const button = e.currentTarget;
                const tabName = button.dataset.tab;
                this.switchTab(tabName);
            });
        });

        // Form submissions
        document.getElementById('applianceForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.addAppliance();
        });

        document.getElementById('billForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.saveBillData();
        });

        document.getElementById('weatherForm').addEventListener('submit', (e) => {
            e.preventDefault();
            this.updateLocation();
        });

        // Real-time updates
        setInterval(() => {
            this.updateDashboard();
        }, 30000); // Update every 30 seconds

        // Home CTA
        window.goToInput = () => this.switchTab('input');

        // Chart granularity toggle
        document.querySelectorAll('.chart-toggle').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const granularity = e.currentTarget.dataset.granularity;
                this.highlightChartToggle(granularity);
                const sim = this.simulateEnergyDemand(granularity);
                this.updateUsageChart(sim.forecast, granularity);
            });
        });

        // Login flow
        const sendBtn = document.getElementById('sendOtpBtn');
        const verifyBtn = document.getElementById('verifyOtpBtn');
        if (sendBtn) {
            sendBtn.addEventListener('click', () => this.sendOtp());
        }
        if (verifyBtn) {
            verifyBtn.addEventListener('click', () => this.verifyOtp());
        }
    }

    switchTab(tabName) {
        // Remove active class from all tabs and content
        document.querySelectorAll('.nav-tab').forEach(tab => {
            tab.classList.remove('active');
        });
        document.querySelectorAll('.tab-content').forEach(content => {
            content.classList.remove('active');
        });

        // Add active class to selected tab and content
        document.querySelector(`[data-tab="${tabName}"]`).classList.add('active');
        document.getElementById(tabName).classList.add('active');

        // No analytics tab
    }

    loadSampleData() {
        // Sample appliance data
        this.appliances = [
            {
                name: 'Washing Machine',
                powerRating: 1500,
                usageHours: 2,
                preferredTime: 'afternoon',
                id: Date.now() + 1
            },
            {
                name: 'Dishwasher',
                powerRating: 1200,
                usageHours: 1.5,
                preferredTime: 'evening',
                id: Date.now() + 2
            },
            {
                name: 'Air Conditioner',
                powerRating: 3000,
                usageHours: 8,
                preferredTime: 'afternoon',
                id: Date.now() + 3
            }
        ];

        // Sample bill data
        this.billData = {
            monthlyBill: 120.00,
            kwhUsed: 800,
            peakRate: 0.25,
            offPeakRate: 0.15
        };

        // Sample weather data
        this.weatherData = {
            zipCode: '12345',
            homeSize: 2000,
            heatingType: 'electric',
            coolingType: 'central-ac',
            temperature: 75,
            humidity: 60
        };
    }

    addAppliance() {
        const form = document.getElementById('applianceForm');
        const formData = new FormData(form);
        
        const appliance = {
            name: document.getElementById('applianceName').value,
            powerRating: parseInt(document.getElementById('powerRating').value),
            usageHours: parseFloat(document.getElementById('usageHours').value),
            preferredTime: document.getElementById('preferredTime').value,
            id: Date.now()
        };

        this.appliances.push(appliance);
        this.showMessage('Appliance added successfully!', 'success');
        form.reset();
        this.generateRecommendations();
        this.updateDashboard();
        this.saveToStorage();
        this.renderApplianceList();
    }

    saveBillData() {
        this.billData = {
            monthlyBill: parseFloat(document.getElementById('monthlyBill').value),
            kwhUsed: parseFloat(document.getElementById('kwhUsed').value),
            peakRate: parseFloat(document.getElementById('peakRate').value),
            offPeakRate: parseFloat(document.getElementById('offPeakRate').value),
            billLimit: parseFloat(document.getElementById('billLimit').value)
        };

        // Popup if bill exceeds limit
        const mb = this.billData.monthlyBill;
        const bl = this.billData.billLimit;
        if (!isNaN(mb) && !isNaN(bl) && mb > bl) {
            alert(`Monthly bill $${mb.toFixed(2)} exceeds your limit $${bl.toFixed(2)}.`);
            this.showMessage(`Monthly bill $${mb.toFixed(2)} exceeds your limit $${bl.toFixed(2)}.`, 'error');
        }

        this.showMessage('Bill data saved successfully!', 'success');
        this.generateRecommendations();
        this.updateDashboard();
        this.saveToStorage();
        this.updateMonthlyInfoCard();
    }

    updateLocation() {
        this.weatherData = {
            zipCode: document.getElementById('zipCode').value,
            homeSize: parseInt(document.getElementById('homeSize').value),
            heatingType: document.getElementById('heatingType').value,
            coolingType: document.getElementById('coolingType').value,
            temperature: this.getRandomTemperature(),
            humidity: this.getRandomHumidity()
        };

        this.showMessage('Location updated successfully!', 'success');
        this.generateRecommendations();
        this.saveToStorage();
        this.updateWeatherCard();
    }

    getRandomTemperature() {
        return Math.floor(Math.random() * 20) + 65; // 65-85°F
    }

    getRandomHumidity() {
        return Math.floor(Math.random() * 40) + 40; // 40-80%
    }

    // AI Simulation Logic
    simulateEnergyDemand(granularity = 'hourly') {
        const currentHour = new Date().getHours();
        const baseDemand = this.calculateBaseDemand();
        const weatherFactor = this.calculateWeatherFactor();
        const timeFactor = this.calculateTimeFactor(currentHour);
        
        return {
            current: baseDemand * weatherFactor * timeFactor,
            peak: baseDemand * weatherFactor * 1.3,
            offPeak: baseDemand * weatherFactor * 0.7,
            forecast: this.generateForecast(granularity)
        };
    }

    calculateBaseDemand() {
        return this.appliances.reduce((total, appliance) => {
            return total + (appliance.powerRating * appliance.usageHours / 24);
        }, 0);
    }

    calculateWeatherFactor() {
        const temp = this.weatherData.temperature;
        const humidity = this.weatherData.humidity;
        
        // Higher temperature and humidity increase energy demand
        let factor = 1.0;
        if (temp > 75) factor += (temp - 75) * 0.02;
        if (humidity > 60) factor += (humidity - 60) * 0.01;
        
        return Math.min(factor, 1.5); // Cap at 50% increase
    }

    calculateTimeFactor(hour) {
        if (hour >= this.peakHours.start && hour < this.peakHours.end) {
            return 1.3; // Peak hours
        } else if (hour >= this.offPeakHours.start || hour < this.offPeakHours.end) {
            return 0.7; // Off-peak hours
        } else {
            return 1.0; // Mid-peak hours
        }
    }

    generateForecast(granularity = 'hourly') {
        if (granularity === 'hourly') {
            const forecast = [];
            for (let i = 0; i < 24; i++) {
                const hour = (new Date().getHours() + i) % 24;
                const baseDemand = this.calculateBaseDemand();
                const weatherFactor = this.calculateWeatherFactor();
                const timeFactor = this.calculateTimeFactor(hour);
                forecast.push({
                    label: `${hour}:00`,
                    demand: baseDemand * weatherFactor * timeFactor,
                    cost: this.calculateHourlyCost(baseDemand * weatherFactor * timeFactor, hour)
                });
            }
            return forecast;
        }

        if (granularity === 'daily') {
            const today = new Date();
            const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
            return Array.from({ length: 7 }).map((_, i) => {
                const dayIndex = (today.getDay() + i) % 7;
                const demand = this.calculateBaseDemand() * this.calculateWeatherFactor() * 24 * (i === 2 ? 1.1 : 1);
                const avgHour = 12;
                return {
                    label: days[dayIndex],
                    demand,
                    cost: demand * (this.isPeakHour(avgHour) ? this.billData.peakRate : this.billData.offPeakRate)
                };
            });
        }

        if (granularity === 'weekly') {
            return Array.from({ length: 12 }).map((_, i) => {
                const demand = this.calculateBaseDemand() * this.calculateWeatherFactor() * 24 * 7 * (1 + (i % 3) * 0.05);
                const avgRate = (this.billData.peakRate + this.billData.offPeakRate) / 2;
                return {
                    label: `W${i + 1}`,
                    demand,
                    cost: demand * avgRate
                };
            });
        }
        return [];
    }

    calculateHourlyCost(demand, hour) {
        const rate = this.isPeakHour(hour) ? this.billData.peakRate : this.billData.offPeakRate;
        return demand * rate;
    }

    isPeakHour(hour) {
        return hour >= this.peakHours.start && hour < this.peakHours.end;
    }

    // Recommendation Engine
    generateRecommendations() {
        this.recommendations = [];
        
        // Analyze each appliance
        this.appliances.forEach(appliance => {
            const currentCost = this.calculateApplianceCost(appliance, appliance.preferredTime);
            const optimalTime = this.findOptimalTime(appliance);
            const optimalCost = this.calculateApplianceCost(appliance, optimalTime);
            const savings = currentCost - optimalCost;
            
            if (savings > 0) {
                this.recommendations.push({
                    appliance: appliance.name,
                    currentTime: appliance.preferredTime,
                    optimalTime: optimalTime,
                    savings: savings,
                    percentage: (savings / currentCost) * 100,
                    type: 'scheduling'
                });
            }
        });

        // Add general recommendations
        this.addGeneralRecommendations();
        
        this.updateRecommendationsUI();
    }

    calculateApplianceCost(appliance, timeSlot) {
        const hourlyRate = this.getRateForTimeSlot(timeSlot);
        const dailyCost = (appliance.powerRating / 1000) * appliance.usageHours * hourlyRate;
        return dailyCost * 30; // Monthly cost
    }

    getRateForTimeSlot(timeSlot) {
        switch (timeSlot) {
            case 'morning':
            case 'afternoon':
                return this.billData.peakRate;
            case 'evening':
                return this.billData.peakRate;
            case 'night':
                return this.billData.offPeakRate;
            // Analytics time-slot keys
            case 'peak':
                return this.billData.peakRate;
            case 'off-peak':
                return this.billData.offPeakRate;
            case 'mid-peak': {
                const peak = this.billData.peakRate ?? 0;
                const off = this.billData.offPeakRate ?? 0;
                return (peak + off) / 2 || peak || off || 0;
            }
            default:
                return this.billData.peakRate;
        }
    }

    findOptimalTime(appliance) {
        const timeSlots = ['morning', 'afternoon', 'evening', 'night'];
        let bestTime = appliance.preferredTime;
        let bestCost = this.calculateApplianceCost(appliance, appliance.preferredTime);
        
        timeSlots.forEach(timeSlot => {
            const cost = this.calculateApplianceCost(appliance, timeSlot);
            if (cost < bestCost) {
                bestCost = cost;
                bestTime = timeSlot;
            }
        });
        
        return bestTime;
    }

    addGeneralRecommendations() {
        // Thermostat recommendation
        if (this.weatherData.temperature > 75) {
            this.recommendations.push({
                appliance: 'Thermostat',
                currentTime: 'current',
                optimalTime: '78°F during peak hours',
                savings: 12.30,
                percentage: 8,
                type: 'thermostat'
            });
        }

        // Solar panel recommendation
        if (this.billData.monthlyBill > 100) {
            this.recommendations.push({
                appliance: 'Solar Panels',
                currentTime: 'none',
                optimalTime: 'rooftop installation',
                savings: 45.00,
                percentage: 35,
                type: 'solar'
            });
        }
    }

    updateRecommendationsUI() {
        const container = document.getElementById('recommendationsList');
        container.innerHTML = '';

        this.recommendations.forEach(rec => {
            const recElement = this.createRecommendationElement(rec);
            container.appendChild(recElement);
        });
    }

    createRecommendationElement(rec) {
        const div = document.createElement('div');
        div.className = 'recommendation-item';
        
        const icon = this.getRecommendationIcon(rec.type);
        const timeText = this.getTimeText(rec);
        
        div.innerHTML = `
            <div class="recommendation-icon">
                <i class="${icon}"></i>
            </div>
            <div class="recommendation-content">
                <h4>${rec.appliance} Optimization</h4>
                <p>${this.getRecommendationText(rec)}</p>
                <div class="savings">
                    <span class="savings-amount">$${rec.savings.toFixed(2)}/month</span>
                    <span class="savings-percentage">${rec.percentage.toFixed(0)}% savings</span>
                </div>
            </div>
            <button class="btn btn-success" onclick="energyOptimizer.applyRecommendation('${rec.appliance}')">
                <i class="fas fa-check"></i> Apply
            </button>
        `;
        
        return div;
    }

    getRecommendationIcon(type) {
        const icons = {
            'scheduling': 'fas fa-clock',
            'thermostat': 'fas fa-thermometer-half',
            'solar': 'fas fa-sun'
        };
        return icons[type] || 'fas fa-lightbulb';
    }

    getTimeText(rec) {
        const timeMap = {
            'morning': '6 AM - 12 PM',
            'afternoon': '12 PM - 6 PM',
            'evening': '6 PM - 12 AM',
            'night': '12 AM - 6 AM'
        };
        return timeMap[rec.optimalTime] || rec.optimalTime;
    }

    getRecommendationText(rec) {
        if (rec.type === 'scheduling') {
            return `Run your ${rec.appliance.toLowerCase()} during ${this.getTimeText(rec)} instead of ${rec.currentTime} to save ${rec.percentage.toFixed(0)}% on energy costs.`;
        } else if (rec.type === 'thermostat') {
            return `Set your thermostat to ${rec.optimalTime} during peak hours (4-8 PM) to reduce AC load.`;
        } else if (rec.type === 'solar') {
            return `Based on your location and usage, solar panels could save you $${rec.savings.toFixed(2)}/month.`;
        }
        return 'Optimize your energy usage for maximum savings.';
    }

    applyRecommendation(applianceName) {
        const appliance = this.appliances.find(app => app.name === applianceName);
        if (appliance) {
            const recommendation = this.recommendations.find(rec => rec.appliance === applianceName);
            if (recommendation) {
                appliance.preferredTime = recommendation.optimalTime;
                this.showMessage(`Applied optimization for ${applianceName}!`, 'success');
                this.generateRecommendations();
                this.updateDashboard();
                this.saveToStorage();
            }
        }
    }

    // Dashboard Updates
    updateDashboard() {
        const simulation = this.simulateEnergyDemand(this.currentGranularity || 'hourly');
        
        // Update current usage
        document.getElementById('currentUsage').textContent = simulation.current.toFixed(1);
        
        // Update monthly savings
        const totalSavings = this.calculateTotalSavings();
        document.getElementById('monthlySavings').textContent = totalSavings.toFixed(2);
        
        // Update carbon footprint
        const carbonFootprint = this.calculateCarbonFootprint();
        document.getElementById('carbonFootprint').textContent = carbonFootprint.toFixed(1);
        
        // Update current rate
        const currentHour = new Date().getHours();
        const currentRate = this.isPeakHour(currentHour) ? this.billData.peakRate : this.billData.offPeakRate;
        document.getElementById('currentRate').textContent = `$${currentRate.toFixed(3)}/kWh`;
        
        // Update usage chart
        this.updateUsageChart(simulation.forecast, this.currentGranularity || 'hourly');

        // Update alerts
        this.updateAlerts();

        // Update monthly info display
        this.updateMonthlyInfoCard();
        // Update weather & location display
        this.updateWeatherCard();
    }

    calculateTotalSavings() {
        return this.recommendations.reduce((total, rec) => total + rec.savings, 0);
    }

    calculateCarbonFootprint() {
        // Average CO2 emissions: 0.4 kg per kWh
        const totalKwh = this.appliances.reduce((total, appliance) => {
            return total + (appliance.powerRating * appliance.usageHours / 1000);
        }, 0);
        return totalKwh * 0.4 * 30; // Monthly
    }

    // Chart Management
    initializeCharts() {
        this.initializeUsageChart();
        // Analytics charts removed
    }

    initializeUsageChart() {
        const ctx = document.getElementById('usageChart').getContext('2d');
        this.charts.usage = new Chart(ctx, {
            type: 'line',
            data: {
                labels: [],
                datasets: [{
                    label: 'Energy Demand (kWh)',
                    data: [],
                    borderColor: '#3498db',
                    backgroundColor: 'rgba(52, 152, 219, 0.1)',
                    tension: 0.4,
                    fill: true
                }, {
                    label: 'Cost ($)',
                    data: [],
                    borderColor: '#e74c3c',
                    backgroundColor: 'rgba(231, 76, 60, 0.1)',
                    tension: 0.4,
                    yAxisID: 'y1'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                scales: {
                    y: {
                        beginAtZero: true,
                        title: {
                            display: true,
                            text: 'Energy Demand (kWh)'
                        }
                    },
                    y1: {
                        type: 'linear',
                        display: true,
                        position: 'right',
                        title: {
                            display: true,
                            text: 'Cost ($)'
                        },
                        grid: {
                            drawOnChartArea: false,
                        },
                    }
                },
                plugins: {
                    legend: {
                        display: true,
                        position: 'top'
                    }
                }
            }
        });
        // default granularity
        this.currentGranularity = 'hourly';
        this.highlightChartToggle('hourly');
    }

    highlightChartToggle(granularity) {
        document.querySelectorAll('.chart-toggle').forEach(btn => {
            if (btn.dataset.granularity === granularity) {
                btn.classList.add('active');
            } else {
                btn.classList.remove('active');
            }
        });
        this.currentGranularity = granularity;
    }

    updateUsageChart(forecast, granularity = 'hourly') {
        const labels = forecast.map(f => f.label);
        const demandData = forecast.map(f => f.demand);
        const costData = forecast.map(f => f.cost);
        
        this.charts.usage.data.labels = labels;
        this.charts.usage.data.datasets[0].data = demandData;
        this.charts.usage.data.datasets[1].data = costData;
        this.charts.usage.update();
    }

    // Analytics functions removed

    // Alerts logic
    updateAlerts() {
        const container = document.getElementById('alertsList');
        if (!container) return;
        container.innerHTML = '';

        const highUsage = this.appliances
            .filter(a => a.powerRating >= 2000)
            .sort((a, b) => b.powerRating - a.powerRating)
            .slice(0, 3);

        highUsage.forEach(app => {
            const p = document.createElement('p');
            p.innerHTML = `<i class="fas fa-bolt"></i> High usage: ${app.name} (${app.powerRating}W)`;
            container.appendChild(p);
        });

        // Optimal time suggestions for next run window
        this.appliances.forEach(app => {
            const bestTime = this.findOptimalTime(app);
            if (bestTime !== app.preferredTime) {
                const p = document.createElement('p');
                p.innerHTML = `<i class=\"fas fa-clock\"></i> Run ${app.name} in ${this.getTimeText({ optimalTime: bestTime })} for savings.`;
                container.appendChild(p);
            }
        });

        // Monthly bill limit alert
        if (this.billData && this.billData.billLimit != null && !isNaN(this.billData.billLimit) && this.billData.monthlyBill != null) {
            const over = Number(this.billData.monthlyBill) > Number(this.billData.billLimit);
            if (over) {
                const p = document.createElement('p');
                p.innerHTML = `<i class=\"fas fa-triangle-exclamation\"></i> Monthly bill $${this.billData.monthlyBill.toFixed(2)} exceeds your limit $${Number(this.billData.billLimit).toFixed(2)}.`;
                container.appendChild(p);
            }
        }
    }

    // Utility Functions
    showMessage(text, type) {
        const message = document.createElement('div');
        message.className = `message ${type}`;
        message.innerHTML = `
            <i class="fas fa-${type === 'success' ? 'check-circle' : type === 'error' ? 'exclamation-circle' : 'info-circle'}"></i>
            ${text}
        `;
        
        const container = document.querySelector('.container');
        container.insertBefore(message, container.firstChild);
        
        setTimeout(() => {
            message.remove();
        }, 5000);
    }

    // Persistence helpers
    saveToStorage() {
        try {
            const payload = {
                appliances: this.appliances,
                billData: this.billData,
                weatherData: this.weatherData,
                session: this.session
            };
            localStorage.setItem('energyOptimizerState', JSON.stringify(payload));
        } catch (err) {
            // Ignore storage errors
        }
    }

    loadFromStorage() {
        try {
            const raw = localStorage.getItem('energyOptimizerState');
            if (!raw) return false;
            const data = JSON.parse(raw);
            this.appliances = Array.isArray(data.appliances) ? data.appliances : [];
            this.billData = data.billData || {};
            this.weatherData = data.weatherData || {};
            this.session = data.session || { isLoggedIn: false, phone: null };
            return true;
        } catch (err) {
            return false;
        }
    }

    populateFormsFromState() {
        // Bill form
        if (this.billData) {
            const monthlyBill = document.getElementById('monthlyBill');
            const kwhUsed = document.getElementById('kwhUsed');
            const peakRate = document.getElementById('peakRate');
            const offPeakRate = document.getElementById('offPeakRate');
            if (monthlyBill && this.billData.monthlyBill != null) monthlyBill.value = this.billData.monthlyBill;
            if (kwhUsed && this.billData.kwhUsed != null) kwhUsed.value = this.billData.kwhUsed;
            if (peakRate && this.billData.peakRate != null) peakRate.value = this.billData.peakRate;
            if (offPeakRate && this.billData.offPeakRate != null) offPeakRate.value = this.billData.offPeakRate;
        }

        // Weather form
        if (this.weatherData) {
            const zipCode = document.getElementById('zipCode');
            const homeSize = document.getElementById('homeSize');
            const heatingType = document.getElementById('heatingType');
            const coolingType = document.getElementById('coolingType');
            if (zipCode && this.weatherData.zipCode != null) zipCode.value = this.weatherData.zipCode;
            if (homeSize && this.weatherData.homeSize != null) homeSize.value = this.weatherData.homeSize;
            if (heatingType && this.weatherData.heatingType) heatingType.value = this.weatherData.heatingType;
            if (coolingType && this.weatherData.coolingType) coolingType.value = this.weatherData.coolingType;
        }

        // Bill limit
        const billLimit = document.getElementById('billLimit');
        if (billLimit && this.billData && this.billData.billLimit != null && !isNaN(this.billData.billLimit)) {
            billLimit.value = this.billData.billLimit;
        }

        // Appliance list
        this.renderApplianceList();
        // Weather card
        this.updateWeatherCard();

        // Login state UI
        const phoneInput = document.getElementById('phoneNumber');
        if (phoneInput && this.session && this.session.phone) {
            phoneInput.value = this.session.phone;
        }
    }

    sendOtp() {
        const phone = (document.getElementById('phoneNumber') || {}).value || '';
        const status = document.getElementById('loginStatus');
        if (!phone || !/^[+0-9]{8,15}$/.test(phone)) {
            if (status) status.textContent = 'Enter a valid phone number (e.g., +15551234567).';
            return;
        }
        // Mock: generate code and store in memory for this session
        this._otpCode = ('' + Math.floor(100000 + Math.random() * 900000));
        const otpInput = document.getElementById('otpCode');
        if (otpInput) otpInput.disabled = false;
        const verifyBtn = document.getElementById('verifyOtpBtn');
        if (verifyBtn) verifyBtn.disabled = false;
        const sendBtn = document.getElementById('sendOtpBtn');
        if (sendBtn) sendBtn.disabled = true;
        if (status) status.textContent = 'OTP sent. Use demo code: ' + this._otpCode;
    }

    verifyOtp() {
        const code = (document.getElementById('otpCode') || {}).value || '';
        const phone = (document.getElementById('phoneNumber') || {}).value || '';
        const status = document.getElementById('loginStatus');
        if (code && code === this._otpCode) {
            this.session = { isLoggedIn: true, phone };
            this.saveToStorage();
            if (status) status.textContent = 'Logged in successfully.';
            this.applyAuthGate();
            this.switchTab('home');
        } else {
            if (status) status.textContent = 'Invalid code. Please try again.';
        }
    }

    applyAuthGate() {
        // Only Login accessible when logged out
        const gateTabs = ['home','dashboard','input','recommendations'];
        const loggedIn = this.session && this.session.isLoggedIn;
        gateTabs.forEach(id => {
            const tabBtn = document.querySelector(`[data-tab="${id}"]`);
            if (tabBtn) tabBtn.disabled = !loggedIn;
        });
        const logoutBtnId = 'logoutBtn';
        if (loggedIn) {
            if (!document.getElementById(logoutBtnId)) {
                const nav = document.querySelector('.nav-tabs');
                const btn = document.createElement('button');
                btn.id = logoutBtnId;
                btn.className = 'nav-tab';
                btn.innerHTML = '<i class="fas fa-sign-out"></i> Logout';
                btn.addEventListener('click', () => {
                    this.session = { isLoggedIn: false, phone: null };
                    this.saveToStorage();
                    this.applyAuthGate();
                    this.switchTab('login');
                });
                if (nav) nav.appendChild(btn);
            }
        } else {
            const btn = document.getElementById(logoutBtnId);
            if (btn) btn.remove();
            // Force Login when logged out
            this.switchTab('login');
        }
    }

    updateWeatherCard() {
        const w = this.weatherData || {};
        const set = (id, text) => {
            const el = document.getElementById(id);
            if (el) el.textContent = text;
        };
        set('zipCodeDisplay', w.zipCode || '—');
        set('homeSizeDisplay', w.homeSize != null ? `${w.homeSize} sq ft` : '—');
        set('heatingDisplay', w.heatingType || '—');
        set('coolingDisplay', w.coolingType || '—');
        set('temperatureDisplay', w.temperature != null ? `${w.temperature}°F` : '—');
        set('humidityDisplay', w.humidity != null ? `${w.humidity}%` : '—');
    }

    updateMonthlyInfoCard() {
        const b = this.billData || {};
        const fmt = (n, digits = 2) => (typeof n === 'number' && !isNaN(n) ? n.toFixed(digits) : '—');
        const set = (id, text) => {
            const el = document.getElementById(id);
            if (el) el.textContent = text;
        };
        set('monthlyBillDisplay', b.monthlyBill != null ? `$${fmt(b.monthlyBill, 2)}` : '—');
        set('kwhUsedDisplay', b.kwhUsed != null ? `${fmt(b.kwhUsed, 0)} kWh` : '—');
        set('peakRateDisplay', b.peakRate != null ? `$${fmt(b.peakRate, 3)}/kWh` : '—');
        set('offPeakRateDisplay', b.offPeakRate != null ? `$${fmt(b.offPeakRate, 3)}/kWh` : '—');
        set('billLimitDisplay', b.billLimit != null && !isNaN(b.billLimit) ? `$${fmt(b.billLimit, 2)}` : '—');
    }

    renderApplianceList() {
        const container = document.getElementById('applianceList');
        if (!container) return;
        container.innerHTML = '';
        if (!this.appliances || this.appliances.length === 0) {
            const p = document.createElement('p');
            p.textContent = 'No appliances added yet.';
            container.appendChild(p);
            return;
        }

        this.appliances.forEach(app => {
            const row = document.createElement('div');
            row.className = 'appliance-row';
            row.innerHTML = `
                <span>${app.name}</span>
                <span>${app.powerRating} W</span>
                <span>${app.usageHours} h/day</span>
                <span>${this.getTimeText({ optimalTime: app.preferredTime })}</span>
            `;
            container.appendChild(row);
        });
    }
}

// Global functions
function showRecommendations() {
    energyOptimizer.switchTab('recommendations');
}

// Initialize the application
const energyOptimizer = new EnergyOptimizer();

// Add some additional utility functions
window.energyOptimizer = energyOptimizer;
