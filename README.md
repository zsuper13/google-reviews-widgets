# Google Reviews Carousel Widget

A self-contained, dependency-free Google Reviews carousel. Drop in one `<script>` tag.

## Files

| File | Purpose |
|------|---------|
| `google-reviews-carousel.js` | The widget — inject into any page |
| `workers/reviews-proxy.js` | Cloudflare Worker — keeps your API key server-side |

---

## 1. Deploy the Cloudflare Worker

### Prerequisites
- A Cloudflare account (free tier is fine)
- [Wrangler CLI](https://developers.cloudflare.com/workers/wrangler/install-and-update/) installed: `npm install -g wrangler`
- A Google Cloud API key with the **Places API** enabled

### Steps

```bash
# Authenticate with Cloudflare
wrangler login

# Create a new Worker project
mkdir reviews-proxy && cd reviews-proxy
wrangler init --type javascript

# Replace the generated worker file with ours
cp /path/to/workers/reviews-proxy.js src/index.js
```

Update `wrangler.toml` to use ES module format:

```toml
name = "reviews-proxy"
main = "src/index.js"
compatibility_date = "2024-01-01"

[vars]
# No public vars needed — API key is a secret (see below)
```

Set the API key as a secret (never committed to git):

```bash
wrangler secret put GOOGLE_API_KEY
# Paste your Google API key when prompted
```

Deploy:

```bash
wrangler deploy
# Output: https://reviews-proxy.<your-subdomain>.workers.dev
```

Test it:

```bash
curl "https://reviews-proxy.<your-subdomain>.workers.dev/?placeId=YOUR_PLACE_ID"
# Should return a JSON array of reviews
```

---

## 2. Find Your Google Place ID

1. Go to [https://developers.google.com/maps/documentation/javascript/examples/places-placeid-finder](https://developers.google.com/maps/documentation/javascript/examples/places-placeid-finder)
2. Search for your business
3. Copy the Place ID (starts with `ChIJ...`)

Alternatively, search on Google Maps, click your business, and extract it from the URL:
```
https://www.google.com/maps/place/.../@.../data=...!1s<PLACE_ID>!...
```

---

## 3. Embed the Widget

### Basic embed

```html
<!-- 1. Target element — the widget replaces this div -->
<div id="reviews-grid"></div>

<!-- 2. Configure before loading the script -->
<script>
  window.ReviewsConfig = {
    proxyUrl: 'https://reviews-proxy.<your-subdomain>.workers.dev/?placeId=YOUR_PLACE_ID',
    accentColor: '#4285F4',   // optional, default Google blue
    bgColor: '#ffffff',        // optional
    autoplayMs: 5000,          // optional, 0 to disable
    minRating: 4,              // optional, filter out low ratings
    maxReviews: 5,             // optional
    fallbackReviews: [         // optional, shown if proxy fails
      {
        author: 'Jane D.',
        rating: 5,
        text: 'Great service, highly recommend!'
      }
    ]
  };
</script>

<!-- 3. Load the widget -->
<script src="google-reviews-carousel.js"></script>
```

### All config options

| Option | Type | Default | Description |
|--------|------|---------|-------------|
| `proxyUrl` | string | `''` | Full URL to your Cloudflare Worker. If empty, falls back to `fallbackReviews` immediately. |
| `accentColor` | string | `'#4285F4'` | Color for avatar, active dot, and nav buttons |
| `bgColor` | string | `'#ffffff'` | Card background color |
| `autoplayMs` | number | `5000` | Milliseconds between auto-advances. Set to `0` to disable. |
| `minRating` | number | `4` | Only show reviews at or above this star rating |
| `maxReviews` | number | `5` | Maximum number of reviews to display |
| `targetId` | string | `'reviews-grid'` | `id` of the element to replace with the carousel |
| `fallbackReviews` | array | `[]` | Hardcoded reviews shown if the proxy is unavailable |

---

## 4. Webflow Instructions

1. In the Webflow Designer, add a **Div Block** where you want the reviews carousel.
2. In the element settings, set its **ID** to `reviews-grid`.
3. Go to **Project Settings → Custom Code → Footer Code** and paste:

```html
<script>
  window.ReviewsConfig = {
    proxyUrl: 'https://reviews-proxy.<your-subdomain>.workers.dev/?placeId=YOUR_PLACE_ID',
    accentColor: '#YOUR_BRAND_COLOR',
    minRating: 4,
    maxReviews: 5,
    fallbackReviews: [
      { author: 'Jane D.', rating: 5, text: 'Amazing experience!' }
    ]
  };
</script>
<script src="https://YOUR_CDN_OR_DOMAIN/google-reviews-carousel.js"></script>
```

4. Publish the site.

> **Tip:** Host `google-reviews-carousel.js` on a CDN (Cloudflare R2, AWS S3, or just your own domain's `/js/` folder) and reference it with an absolute URL.

---

## 5. Hosting the JS File

The widget is a single static file. Options:

- **Same domain** — put it in your site's `/js/` directory
- **Cloudflare R2** — upload via the dashboard or `wrangler r2 object put`
- **GitHub Pages** — commit to a public repo, use the raw `jsdelivr.net` CDN URL:
  ```
  https://cdn.jsdelivr.net/gh/YOUR_USERNAME/YOUR_REPO/google-reviews-carousel.js
  ```

---

## 6. Customizing the Look

All CSS is injected at runtime with classes prefixed `.sy-`. Override any style after the script loads:

```html
<style>
  .sy-card {
    border-radius: 4px;      /* less rounded */
    box-shadow: none;
    border: 1px solid #e0e0e0;
  }
  .sy-text {
    font-size: 14px;
  }
</style>
```

---

## How It Works

```
Page load
  → window.ReviewsConfig parsed
  → XHR GET proxyUrl (6s timeout)
    → Cloudflare Worker fetches Google Places API (server-side, key hidden)
    → Returns [{author, rating, text}] filtered to 5-star reviews
  → Widget builds carousel, injects CSS, replaces #reviews-grid
  → If proxy fails/times out → fallbackReviews rendered instead
```

The Google API key never appears in client-side code. The Cloudflare Worker also caches responses for 1 hour at the edge, keeping you well under Google's API quota.
