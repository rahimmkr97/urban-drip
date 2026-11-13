# Urban Drip

Urban Drip phone app to manage shoe stock (models, sizes, quantities) and track pairs shipped with E-com Delivery.

## Put it online (free, ~5 minutes)
1. Create a new GitHub repo (e.g. `shoe-stock`) and upload all these files, keeping the `api` folder.
2. Go to vercel.com → Add New → Project → import that repo → Deploy (no settings to change).
3. Open the Vercel link on your phone → browser menu → "Add to Home screen". It now opens like an app.

It must be on Vercel (not GitHub Pages) because `api/zr.js` is the small relay that lets the phone talk to E-com Delivery.

## Connect E-com Delivery
In your E-com Delivery account open the API page and copy the KEY and the Token.
In the app: Settings → paste both → "Save & test". (ZR Express was removed in version 20.)

## Tips
- Name your E-com products with the model and size (e.g. "Air Force 1 42"), or add keywords to each model, so orders link automatically.
- Data stays on the phone. Use Settings → Export backup from time to time.

## Online backup & sync (free Firebase, ~10 minutes, once)
Keeps your stock and deliveries online and lets several phones (or your PC) share the same data.

1. Go to console.firebase.google.com → **Add project** → name it e.g. `urban-drip` (Google Analytics not needed). Stay on the free **Spark** plan.
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable → Save.**
3. **Build → Firestore Database → Create database** → pick a location (europe-west is closest) → start in **production mode**.
4. In Firestore, open the **Rules** tab, replace everything with this, then **Publish**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{uid}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == uid;
    }
  }
}
```

5. **Project settings (gear icon) → General → Your apps → Web (</>)** → give it a name → **Register app**. Copy the whole `const firebaseConfig = { ... }` block.
6. Easiest: put the block in `firebase-config.js` (replace `null` with it) so every phone only asks for email + password. Otherwise, in the app: **Settings → Online backup & sync** → paste the block → **Connect Firebase project** → enter an email and password → **Create account**.
7. On any other phone: open the app, paste the same block, and **Sign in** with the same email and password. Do this before adding stock on that phone.

The cloud icon at the top right shows the state: green tick = everything backed up, amber = saving, red = problem (details in Settings).
The app keeps working offline; changes upload when the connection comes back.
Each phone downloads everything once, then only what changed, which keeps you well inside Firebase's free limits (50,000 reads and 20,000 writes per day).
Your E-com key, fees and push keys are shared between phones through Firebase, so a new phone only needs to sign in.
If two phones edit the same model at the exact same moment, the last save wins.

## Orders & returns
- **Orders** lists every E-com Delivery order with its exact E-com status (Not shipped yet, Ready to ship, Shipped, Delivered, Returning, Returned). While the app is open it checks E-com every minute; new orders get a blue outline and a badge.
- Products from your E-com orders: the first fetch opens a review screen listing each product with its model name and size, so you can fix or untick lines before adding them to Stock at 0 pairs (Settings → "Review products from my E-com orders" opens it again). Delivery fees and remarks are ignored. Products in later orders are added automatically. A negative size count means pairs were ordered before you entered stock for it.
- **Returns** lists parcels E-com has returned or is sending back. Tap **Scan a returned parcel**, point the camera at the QR code on the E-com label, and confirm: the pair goes back into stock. You can also type the tracking number.

## Dashboard
First screen of the app. For Today / 7 days / This month / All time (by order date), from your E-com orders:
- Total earnings = amount of delivered orders − 200 DA per return − 100 DA per swap (fees editable in Settings).
- Pairs in stock, orders, returns, swaps, delivery success rate, and best-selling models (pairs delivered; returned pairs don't count).
- Swaps are detected from E-com's exchange flag or a note mentioning "échange"/"swap"; you can also tick "This order is a swap" in an order's Details.

## Swaps
Returns tab → **Swaps**. A swap is a returned pair that E-com sends to a new client instead of back to you.
- Found automatically when E-com links the new order to the returned parcel, or when a note mentions it.
- **To confirm**: a new order for the same model and size as a returned pair still at E-com. Tap Confirm swap or Not a swap.
- **Pairs waiting at E-com**: returned pairs not back yet. Tap "Sent to another client" to choose the order that got it.
- Stock: a swapped pair never comes back to stock, and the new order doesn't take a pair from your shelf. Undo puts everything back.

## Cancellation alerts
- While the app is open it checks E-com every 2 minutes. When an order is cancelled it shows a phone notification with the reason, and lists it at the top of the Dashboard.
- iPhone: notifications work only when the app was added to the home screen (iOS 16.4+) and opened from that icon.

## Exchanges (échange)
Returns tab → **Exchanges**. A client changes the size: E-com delivers the new pair and brings the old pair back.
- Found automatically from E-com's exchange marking (or a note with "échange"/"exchange"). You can also tick "This order is an exchange" in an order's Details.
- The new pair is taken from stock. The old pair comes back to stock when you tap **Old pair back in stock** or scan the parcel's label (the new or the old order's label both work).
- The old pair is read from E-com (returned products, or the original order). If E-com doesn't say, choose the model and size on the card.
- Dashboard: each exchange counts −200 DA (editable in Settings). Exchange parcels are not counted as new orders or best sellers.

## Charges (ads)
Dashboard → **Charges**. Add each ad payment in euros with the sponsored model and date, and enter how many dinars 1 € cost you each month.
Per model: total paid (€ and DA), pairs sold (delivered, same period) and ad cost per pair sold. The total in DA is subtracted from earnings on the Overview. Charges and rates sync between devices.

## Delivered alerts & light/dark mode
- Settings → Notifications: "Notify me when an order is delivered" and "...cancels an order". With the app closed, the phone link (Also when the app is closed) carries these choices; after changing them, copy the new link into E-com.
- The sun/moon button at the top switches Auto (follows the phone) → Light → Dark. Also in Settings → Appearance. Saved per device.

## Admin & workers
- You (the account that owns the data) are the **admin**: you see everything.
- Settings → **Team**: add a worker by email. On the worker's phone: Settings → Create account (or Sign in) with that email.
- Under each worker, tick what they may do: change pair counts, add/edit models, Dispatch, Returns, see all orders, Dashboard, Charges. The worker's app changes by itself within seconds. Workers can never delete models or orders, or open Settings.
- **One-time step (version 20):** Settings → Team → **Copy rules**, then Firebase console → Firestore Database → Rules → replace everything → **Publish**. Until then workers only see Stock.
- Remove a worker in Settings → Team: access stops immediately.

## Brands
Each model has a brand (set when you edit the model). Brands are filled in automatically from the model name (Air Force/Jordan/Dunk → Nike, Samba/Gazelle → Adidas, 550/9060 → New Balance…). Stock has brand filter buttons with the number of pairs per brand.

## Arrange stock
Stock is grouped by brand. Tap the ⇅ button next to search: drag brands (which brand comes first) or models inside a brand into any order. The order syncs to all devices.

## Safe sync (v18)
- Devices send only the fields they changed; pair counts are sent as +/- changes, so the PC, phones and workers can all edit stock at the same time without overwriting each other. Device clocks no longer matter.
- **Stock restore points** (Settings): a copy of the stock is kept on each device when the app opens, every hour, and every time another device lowers the stock. "Restore" puts those counts back on every device.

## If the app is stuck on one device
Open your app address with `?rescue` at the end (for example https://your-app.vercel.app/?rescue). From there: see the last error, save a copy of that device's data (file), and reset that device's copy. Your Firebase data is not touched; after signing in again everything comes back.

## E-com Delivery (v19)
Settings → Delivery company → **E-com Delivery**: paste the **KEY** and **Token** from your E-com account's API page, then **Save & test**.
- Uses https://ecom-dz.com/api_v2 through the app's own relay (`api/ecom.js`, read-only: it can't create or delete parcels).
- Checks the newest parcels every 2 minutes and everything every 30 minutes, staying under E-com's limits (50/min, 2000/h, 20000/day).
- The first E-com import is history only (no stock taken, no notifications). Old E-com orders stay in the app.
- Statuses come from E-com's own "situations" list. Notifications for delivered/cancelled work while the app is open.

## Dispatch (v20)
- New **Dispatch** tab: scan the QR code on the E-com label when the parcel leaves. The pair is taken out of stock at that moment.
- New E-com orders wait in **To dispatch**. If nobody scans an order, its pair leaves stock when E-com marks it shipped. An order cancelled before dispatch never touches the stock.
- You can turn this off in Settings (then pairs leave stock as soon as the order arrives, like before).
- Version 20 also removed ZR Express: its settings and its old orders are erased. Stock counts were not changed.
