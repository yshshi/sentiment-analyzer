const fileInput = document.getElementById('file-input');
const fileName = document.getElementById('file-name');
const analyzeBtn = document.getElementById('analyze-btn');
const btnText = document.getElementById('btn-text');
const spinner = document.getElementById('spinner');
const chartContainer = document.getElementById('chart-container');
const errorMessage = document.getElementById('error-message');
const reviewsContainer = document.getElementById('reviews-container');
const reviewsTitle = document.getElementById('reviews-title');
const reviewsList = document.getElementById('reviews-list');
const closeReviewsBtn = document.getElementById('close-reviews');

let selectedFile = null;
let chartInstance = null;
let groupedReviews = {};

fileInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (file) {
        selectedFile = file;
        fileName.textContent = file.name;
        analyzeBtn.disabled = false;
        errorMessage.textContent = '';
        chartContainer.style.display = 'none';
        reviewsContainer.style.display = 'none';
    } else {
        selectedFile = null;
        fileName.textContent = 'Choose a file (CSV or Excel)';
        analyzeBtn.disabled = true;
    }
});

analyzeBtn.addEventListener('click', async () => {
    if (!selectedFile) return;

    analyzeBtn.disabled = true;
    btnText.textContent = 'Analyzing…';
    spinner.style.display = 'inline-block';
    errorMessage.textContent = '';
    chartContainer.style.display = 'none';
    reviewsContainer.style.display = 'none';
    reviewsList.innerHTML = '';
    reviewsTitle.textContent = '';

    const formData = new FormData();
    formData.append('file', selectedFile);

    try {
        const response = await fetch('/analyze', {
            method: 'POST',
            body: formData
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Analysis failed');
        }

        if (data.success) {
            groupedReviews = data.grouped_reviews;
            displayChart(data.sentiment_percentages);
        } else {
            throw new Error('Analysis failed');
        }
    } catch (error) {
        errorMessage.textContent = `Error: ${error.message}`;
    } finally {
        btnText.textContent = 'Analyze';
        spinner.style.display = 'none';
        analyzeBtn.disabled = false;
    }
});

function displayChart(sentimentData) {
    chartContainer.style.display = 'block';

    const ctx = document.getElementById('sentiment-chart').getContext('2d');

    if (chartInstance) {
        chartInstance.destroy();
    }

    chartInstance = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: ['Positive', 'Negative', 'Neutral'],
            datasets: [{
                data: [
                    sentimentData.Positive || 0,
                    sentimentData.Negative || 0,
                    sentimentData.Neutral || 0
                ],
                backgroundColor: [
                    '#4ade80',
                    '#f87171',
                    '#fbbf24'
                ],
                borderColor: '#ffffff',
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: true,
            onClick: (event, elements) => {
                if (elements.length > 0) {
                    const index = elements[0].index;
                    const label = chartInstance.data.labels[index];
                    showReviews(label);
                }
            },
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 20,
                        font: {
                            size: 14,
                            family: "'Segoe UI', Tahoma, Geneva, Verdana, sans-serif"
                        }
                    }
                },
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            return context.label + ': ' + context.parsed + '%';
                        }
                    }
                }
            }
        }
    });
}

function showReviews(sentiment) {
    const reviews = groupedReviews[sentiment] || [];
    
    reviewsTitle.textContent = `${sentiment} Feedback (${reviews.length} reviews)`;
    reviewsList.innerHTML = '';
    
    const sentimentColors = {
        'Positive': '#4ade80',
        'Negative': '#f87171',
        'Neutral': '#fbbf24'
    };
    
    if (reviews.length === 0) {
        reviewsList.innerHTML = '<p class="no-reviews">No reviews found for this sentiment.</p>';
    } else {
        reviews.forEach((review, index) => {
            const reviewCard = document.createElement('div');
            reviewCard.className = 'review-card';
            reviewCard.style.borderLeftColor = sentimentColors[sentiment];
            reviewCard.innerHTML = `
                <div class="review-number">#${index + 1}</div>
                <div class="review-text">${review}</div>
            `;
            reviewsList.appendChild(reviewCard);
        });
    }
    
    reviewsContainer.style.display = 'block';
}

closeReviewsBtn.addEventListener('click', () => {
    reviewsContainer.style.display = 'none';
});
