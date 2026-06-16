import time
import re
import requests
import xml.etree.ElementTree as ET
from bs4 import BeautifulSoup
from flask import Flask, jsonify, render_template, request

app = Flask(__name__)

# Cache store
CACHE_DURATION = 300  # 5 minutes in seconds
cache = {
    "data": None,
    "last_fetched": 0
}

def fetch_and_parse_feed(force=False):
    now = time.time()
    if not force and cache["data"] and (now - cache["last_fetched"] < CACHE_DURATION):
        return cache["data"], cache["last_fetched"], False

    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    response = requests.get(url, timeout=10)
    response.raise_for_status()
    
    root = ET.fromstring(response.content)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    all_updates = []
    
    for entry in root.findall('atom:entry', ns):
        date_str = entry.find('atom:title', ns).text  # e.g., "June 15, 2026"
        updated_raw = entry.find('atom:updated', ns).text
        
        # Get link
        link_elem = entry.find("atom:link[@rel='alternate']", ns)
        link = link_elem.attrib.get('href') if link_elem is not None else ""
        if not link:
            link_elem = entry.find("atom:link", ns)
            link = link_elem.attrib.get('href') if link_elem is not None else ""
            
        content_elem = entry.find('atom:content', ns)
        content_html = content_elem.text if content_elem is not None else ""
        
        soup = BeautifulSoup(content_html, 'lxml')
        h3s = soup.find_all('h3')
        
        sub_updates = []
        if not h3s:
            plain_text = soup.get_text().strip()
            plain_text = re.sub(r'\n+', '\n', plain_text)
            sub_updates.append({
                "type": "Update",
                "content_html": content_html,
                "plain_text": plain_text
            })
        else:
            current_type = None
            current_elements = []
            
            # Iterate through the elements at the top-level of body (or root of soup)
            body_element = soup.body if soup.body else soup
            for child in body_element.children:
                if isinstance(child, str) and not child.strip():
                    continue
                if child.name == 'h3':
                    if current_type:
                        html_content = "".join(current_elements).strip()
                        sub_soup = BeautifulSoup(html_content, 'html.parser')
                        plain_text = sub_soup.get_text().strip()
                        plain_text = re.sub(r'\n+', '\n', plain_text)
                        sub_updates.append({
                            "type": current_type,
                            "content_html": html_content,
                            "plain_text": plain_text
                        })
                    current_type = child.text.strip()
                    current_elements = []
                else:
                    if current_type is None:
                        current_type = "Update"
                    current_elements.append(str(child))
            
            if current_type:
                html_content = "".join(current_elements).strip()
                sub_soup = BeautifulSoup(html_content, 'html.parser')
                plain_text = sub_soup.get_text().strip()
                plain_text = re.sub(r'\n+', '\n', plain_text)
                sub_updates.append({
                    "type": current_type,
                    "content_html": html_content,
                    "plain_text": plain_text
                })
        
        for idx, sub in enumerate(sub_updates):
            safe_date = date_str.replace(",", "").replace(" ", "_")
            unique_id = f"{safe_date}_{idx}"
            
            all_updates.append({
                "id": unique_id,
                "date": date_str,
                "updated_raw": updated_raw,
                "type": sub["type"],
                "content_html": sub["content_html"],
                "plain_text": sub["plain_text"],
                "link": link
            })
            
    cache["data"] = all_updates
    cache["last_fetched"] = now
    return all_updates, now, True

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def releases():
    force = request.args.get('refresh', 'false').lower() == 'true'
    try:
        data, last_fetched, fetched_new = fetch_and_parse_feed(force=force)
        return jsonify({
            "status": "success",
            "last_fetched": last_fetched,
            "fetched_new": fetched_new,
            "count": len(data),
            "releases": data
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, host='127.0.0.1', port=5000)
