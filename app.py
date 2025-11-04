from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
import pandas as pd
import nltk
from nltk.corpus import stopwords
from nltk.sentiment.vader import SentimentIntensityAnalyzer
from nltk.stem import WordNetLemmatizer
import re
import io
import os

app = Flask(__name__)
CORS(app)

nltk.download('stopwords', quiet=True)
nltk.download('wordnet', quiet=True)
nltk.download('vader_lexicon', quiet=True)
nltk.download('omw-1.4', quiet=True)

stop_words = set(stopwords.words("english"))
lemmatizer = WordNetLemmatizer()
sia = SentimentIntensityAnalyzer()

def clean_text(text):
    text = str(text).lower()
    text = re.sub(r'[^\w\s]', '', text)
    text = re.sub(r'\d', '', text)
    words = text.split()
    words = [w for w in words if w not in stop_words]
    words = [lemmatizer.lemmatize(w) for w in words]
    return " ".join(words)

def get_sentiment(text):
    score = sia.polarity_scores(text)
    if score["compound"] > 0.05:
        return "Positive"
    elif score["compound"] < -0.05:
        return "Negative"
    else:
        return "Neutral"

@app.route("/analyze", methods=["POST"])
def analyze_feedback():
    if 'file' not in request.files:
        return jsonify({"error": "No file uploaded"}), 400

    file = request.files['file']
    filename = file.filename
    
    try:
        if filename.endswith('.csv'):
            df = pd.read_csv(file)
        elif filename.endswith('.xlsx'):
            df = pd.read_excel(file)
        else:
            return jsonify({"error": "Invalid file format. Please upload CSV or Excel files only."}), 400
    except Exception as e:
        return jsonify({"error": f"Error reading file: {str(e)}"}), 400

    if "reviewText" not in df.columns:
        return jsonify({"error": "Missing 'reviewText' column in the uploaded file"}), 400
    
    if df.empty or df["reviewText"].dropna().empty:
        return jsonify({"error": "The uploaded file contains no valid data to analyze"}), 400

    df["cleaned_text"] = df["reviewText"].apply(clean_text)
    df["sentiment"] = df["cleaned_text"].apply(get_sentiment)

    sentiment_counts = df["sentiment"].value_counts().to_dict()
    total = sum(sentiment_counts.values())
    
    if total == 0:
        return jsonify({"error": "No valid text data found for sentiment analysis"}), 400

    sentiment_percentages = {
        "Positive": round((sentiment_counts.get("Positive", 0) / total) * 100, 2),
        "Negative": round((sentiment_counts.get("Negative", 0) / total) * 100, 2),
        "Neutral": round((sentiment_counts.get("Neutral", 0) / total) * 100, 2)
    }
    
    grouped_reviews = {
        "Positive": df[df["sentiment"] == "Positive"]["reviewText"].tolist(),
        "Negative": df[df["sentiment"] == "Negative"]["reviewText"].tolist(),
        "Neutral": df[df["sentiment"] == "Neutral"]["reviewText"].tolist()
    }

    return jsonify({
        "success": True,
        "sentiment_counts": sentiment_counts,
        "sentiment_percentages": sentiment_percentages,
        "grouped_reviews": grouped_reviews
    })

@app.route("/")
def home():
    return render_template("index.html")

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=False)
