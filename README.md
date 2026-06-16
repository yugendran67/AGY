# BigQuery Release Notes Explorer

A beautiful and modern web application built using **Python Flask** and vanilla **HTML, CSS, and JavaScript** that fetches the official Google Cloud BigQuery RSS/Atom release notes feed, parses them into structured individual updates, and displays them on a glassmorphic timeline.

## Features
* 🕒 **Granular Updates Timeline**: Parses feed content and splits it by `<h3>` tags (Features, Issues, Changes, Deprecations) to view individual updates clearly.
* 🔍 **Real-time Search & Filter**: Search updates by keywords or filter by category pills.
* 🔄 **Dynamic Refresh**: Refresh the feed with an interactive spinner that fetches directly from the source (bypassing the memory cache).
* 📋 **Clipboard Copying**: Copy details of any specific update directly with success feedback.
* 🐦 **X / Twitter Sharing**: Pre-formats and truncates updates to fit within Twitter's 280-character limit, launching a Web Intent share window.

## Installation & Setup

1. **Clone the repository**:
   ```bash
   git clone <your-repo-url>
   cd bigquery-release-explorer
   ```

2. **Install dependencies**:
   ```bash
   pip install flask requests beautifulsoup4 lxml
   ```

3. **Run the server**:
   ```bash
   python app.py
   ```
   Open your browser and navigate to `http://127.0.0.1:5000`.
