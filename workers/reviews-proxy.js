/**
 * reviews-proxy.js
 * Cloudflare Worker — Google Places API proxy for the reviews carousel widget.
 *
 * Secrets (set via wrangler secret put):
 *   GOOGLE_API_KEY  — Google Cloud API key with Places API enabled
 *
 * Usage:
 *   GET https://your-worker.workers.dev/?placeId=ChIJ...
 *
 * Returns:
 *   JSON array: [{ author, rating, text }]
 */

export default {
  async fetch(request, env) {

    /* -----------------------------------------------------------------------
       CORS — allow any origin so the widget can run on any domain
       ----------------------------------------------------------------------- */
    const corsHeaders = {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
    };

    /* Preflight */
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    /* Only GET allowed */
    if (request.method !== 'GET') {
      return new Response('Method Not Allowed', { status: 405, headers: corsHeaders });
    }

    /* -----------------------------------------------------------------------
       Validate inputs
       ----------------------------------------------------------------------- */
    const url = new URL(request.url);
    const placeId = url.searchParams.get('placeId');

    if (!placeId) {
      return jsonError('Missing required query parameter: placeId', 400, corsHeaders);
    }

    /* Basic placeId sanity check — Google Place IDs start with ChIJ or similar
       and are alphanumeric + underscores/hyphens, typically 27 chars */
    if (!/^[A-Za-z0-9_-]{10,200}$/.test(placeId)) {
      return jsonError('Invalid placeId format', 400, corsHeaders);
    }

    if (!env.GOOGLE_API_KEY) {
      return jsonError('Worker misconfigured: GOOGLE_API_KEY secret not set', 500, corsHeaders);
    }

    /* -----------------------------------------------------------------------
       Fetch from Google Places API (Details endpoint)
       ----------------------------------------------------------------------- */
    const fields = 'reviews';
    const language = 'en';
    const placesUrl =
      `https://maps.googleapis.com/maps/api/place/details/json` +
      `?place_id=${encodeURIComponent(placeId)}` +
      `&fields=${fields}` +
      `&language=${language}` +
      `&key=${env.GOOGLE_API_KEY}`;

    let placesResponse;
    try {
      placesResponse = await fetch(placesUrl);
    } catch (err) {
      return jsonError('Failed to reach Google Places API', 502, corsHeaders);
    }

    if (!placesResponse.ok) {
      return jsonError(
        'Google Places API returned HTTP ' + placesResponse.status,
        502,
        corsHeaders
      );
    }

    let data;
    try {
      data = await placesResponse.json();
    } catch (err) {
      return jsonError('Failed to parse Google Places API response', 502, corsHeaders);
    }

    if (data.status !== 'OK') {
      return jsonError(
        'Google Places API error: ' + (data.status || 'unknown'),
        502,
        corsHeaders
      );
    }

    /* -----------------------------------------------------------------------
       Shape the response — return only what the widget needs
       ----------------------------------------------------------------------- */
    const raw = (data.result && data.result.reviews) || [];

    const reviews = raw.map(function (r) {
      return {
        author: r.author_name || 'Anonymous',
        rating: r.rating || 0,
        text:   r.text   || '',
      };
    });

    return new Response(JSON.stringify(reviews), {
      status: 200,
      headers: Object.assign({}, corsHeaders, {
        'Content-Type': 'application/json',
        /* Cache for 1 hour at the edge — reviews don't change that often */
        'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      }),
    });
  },
};

/* -------------------------------------------------------------------------
   Helper
   ------------------------------------------------------------------------- */
function jsonError(message, status, corsHeaders) {
  return new Response(JSON.stringify({ error: message }), {
    status: status,
    headers: Object.assign({}, corsHeaders, { 'Content-Type': 'application/json' }),
  });
}
