# Urban Drip

Urban Drip phone app to manage shoe stock (models, sizes, quantities) and track pairs shipped with ZR Express.

## Put it online (free, ~5 minutes)
1. Create a new GitHub repo (e.g. `shoe-stock`) and upload all these files, keeping the `api` folder.
2. Go to vercel.com → Add New → Project → import that repo → Deploy (no settings to change).
3. Open the Vercel link on your phone → browser menu → "Add to Home screen". It now opens like an app.

It must be on Vercel (not GitHub Pages) because `api/zr.js` is the small relay that lets the phone talk to ZR Express.

## Connect ZR Express
In your ZR Express dashboard (zrexpress.app) open the API section, create an API key and copy your Tenant ID.
In the app: Settings → paste both → "Save & test".

## Tips
- Name your ZR products with the model and size (e.g. "Air Force 1 42"), or add keywords to each model, so orders link automatically.
- Data stays on the phone. Use Settings → Export backup from time to time.
