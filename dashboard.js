let charts = {};

// -------------------- Page Load --------------------
document.addEventListener('DOMContentLoaded', () => {
    loadDashboardData();

    document
        .getElementById('predictionForm')
        .addEventListener('submit', handlePrediction);

    document
        .getElementById('clearHistory')
        .addEventListener('click', clearHistory);

    setInterval(loadDashboardData, 30000);
});

// -------------------- Load Dashboard Data --------------------
async function loadDashboardData() {
    try {
        const response = await fetch('/api/stats');
        const data = await response.json();

        updateStatCards(data);
        updateCharts(data);
        updateRecentPredictions(data.recent_predictions);
    } catch (error) {
        console.error('Error loading dashboard data:', error);
    }
}

// -------------------- Stat Cards --------------------
function updateStatCards(data) {
    document.getElementById('totalPredictions').textContent =
        data.total_predictions || 0;

    if (data.avg_confidence_by_model?.length > 0) {
        const avgConf =
            data.avg_confidence_by_model.reduce(
                (sum, item) => sum + item.avg_confidence,
                0
            ) / data.avg_confidence_by_model.length;

        document.getElementById('avgConfidence').textContent =
            (avgConf * 100).toFixed(1) + '%';
    }

    document.getElementById('modelsUsed').textContent =
        data.predictions_by_model?.length || 0;

    if (data.predictions_by_class?.length > 0) {
        const topPred = data.predictions_by_class.reduce((a, b) =>
            b.count > a.count ? b : a
        );
        document.getElementById('topPrediction').textContent =
            topPred._id.charAt(0).toUpperCase() + topPred._id.slice(1);
    }
}

// -------------------- Charts --------------------
function updateCharts(data) {
    // Predictions by Class
    if (data.predictions_by_class) {
        createOrUpdateChart('predictionsByClass', {
            type: 'bar',
            data: {
                labels: data.predictions_by_class.map(i =>
                    i._id.charAt(0).toUpperCase() + i._id.slice(1)
                ),
                datasets: [{
                    data: data.predictions_by_class.map(i => i.count),
                    backgroundColor: [
                        'rgba(102,126,234,0.8)',
                        'rgba(118,75,162,0.8)',
                        'rgba(237,100,166,0.8)'
                    ]
                }]
            },
            options: {
                responsive: true,
                plugins: { legend: { display: false } }
            }
        });
    }

    // Predictions by Model
    if (data.predictions_by_model) {
        createOrUpdateChart('predictionsByModel', {
            type: 'doughnut',
            data: {
                labels: data.predictions_by_model.map(i =>
                    i._id.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())
                ),
                datasets: [{
                    data: data.predictions_by_model.map(i => i.count),
                    backgroundColor: [
                        'rgba(102,126,234,0.8)',
                        'rgba(118,75,162,0.8)'
                    ]
                }]
            },
            options: { responsive: true }
        });
    }

    // Confidence Distribution
    if (data.confidence_distribution) {
        createOrUpdateChart('confidenceDistribution', {
            type: 'pie',
            data: {
                labels: data.confidence_distribution.map(i => i._id),
                datasets: [{
                    data: data.confidence_distribution.map(i => i.count),
                    backgroundColor: [
                        'rgba(40,167,69,0.8)',
                        'rgba(255,193,7,0.8)',
                        'rgba(220,53,69,0.8)'
                    ]
                }]
            }
        });
    }

    // Model Comparison
    if (data.avg_confidence_by_model) {
        createOrUpdateChart('modelComparison', {
            type: 'bar',
            data: {
                labels: data.avg_confidence_by_model.map(i =>
                    i._id.replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())
                ),
                datasets: [{
                    label: 'Average Confidence (%)',
                    data: data.avg_confidence_by_model.map(i =>
                        (i.avg_confidence * 100).toFixed(2)
                    ),
                    backgroundColor: 'rgba(102,126,234,0.8)'
                }]
            },
            options: {
                scales: {
                    y: { beginAtZero: true, max: 100 }
                }
            }
        });
    }
}

function createOrUpdateChart(id, config) {
    const ctx = document.getElementById(id);
    if (charts[id]) charts[id].destroy();
    charts[id] = new Chart(ctx, config);
}

// -------------------- Recent Predictions --------------------
function updateRecentPredictions(predictions) {
    const container = document.getElementById('recentPredictionsList');

    if (!predictions?.length) {
        container.innerHTML =
            '<p style="text-align:center;color:#999;">No predictions yet</p>';
        return;
    }

    container.innerHTML = '';

    predictions.forEach(pred => {
        const item = document.createElement('div');
        item.className = 'prediction-item';

        const timestamp = new Date(pred.timestamp.$date || pred.timestamp);

        item.innerHTML = `
            <div class="prediction-time">${timestamp.toLocaleString()}</div>
            <div class="prediction-class">${pred.prediction}</div>
            <div class="prediction-model">${pred.model.replace('_', ' ')}</div>
            <div class="prediction-confidence">
                ${(pred.confidence * 100).toFixed(1)}%
            </div>
        `;

        container.appendChild(item);
    });
}

// -------------------- Prediction --------------------
async function handlePrediction(e) {
    e.preventDefault();

    const features = [
        +sepal_length.value,
        +sepal_width.value,
        +petal_length.value,
        +petal_width.value
    ];

    const model = document.getElementById('model').value;

    try {
        const response = await fetch('/api/predict', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ features, model })
        });

        const data = await response.json();

        if (!response.ok) throw new Error(data.error);

        const result = document.getElementById('predictionResult');
        result.style.display = 'block';
        result.innerHTML = `
            <strong>Prediction:</strong> ${data.prediction.toUpperCase()}<br>
            <strong>Confidence:</strong> ${(data.confidence * 100).toFixed(2)}%<br>
            <strong>Model:</strong> ${data.model_used.replace('_', ' ')}
        `;

        setTimeout(loadDashboardData, 500);
    } catch (error) {
        alert('Prediction failed: ' + error.message);
    }
}

// -------------------- Clear History --------------------
async function clearHistory() {
    if (!confirm('Are you sure you want to clear all prediction history?')) return;

    try {
        const response = await fetch('/api/clear-history', { method: 'POST' });
        const data = await response.json();

        if (data.success) {
            alert(`Cleared ${data.deleted_count} predictions`);
            loadDashboardData();
        }
    } catch (error) {
        alert('Failed to clear history: ' + error.message);
    }
}

