# App Store & Google Play submission checklist

## Privacy & compliance

- Privacy Policy URL: `https://frugalfindr.com/privacy`
- Terms URL: `https://frugalfindr.com/terms`
- Support email: `support@frugalfindr.com`
- Account deletion: Profile → Delete account (`delete-account` Edge Function)
- Location usage strings already in [`app.config.ts`](../app.config.ts)

## Apple App Privacy (nutrition labels)

Declare:

| Data type | Linked to user? | Used for tracking? | Purpose |
|-----------|-----------------|--------------------|---------|
| Email | Yes | No | Account |
| Name | Yes | No | Profile |
| Precise location | Yes (when permitted) | No | App functionality |
| Coarse location (opt-in analytics) | Yes | No | Analytics (opt-in) |
| Photos | Yes | No | App functionality |
| Purchases | Yes | No | App functionality |
| Product interaction | Yes | No | Analytics |

## Screenshots to capture (TestFlight / preview build)

1. Map with yard sale + thrift pins
2. Today list with tag filters
3. Yard sale detail (location hidden vs live)
4. Post yard sale form
5. Premium upgrade screen

Suggested device sizes: iPhone 6.7", iPhone 6.5", iPad 13".

## Store listing copy (draft)

**Name:** FrugalFindr

**Subtitle:** Yard sales & thrift near you

**Description:**
FrugalFindr helps you find today's yard sales and thrift shops nearby. Browse a map, filter by tags like clothing and tools, and get directions when a sale is live. Hosts can post sales with photos — exact addresses stay private until the sale starts.

**Keywords:** yard sale, thrift, garage sale, flea market, thrifting, local deals

## Build & submit

```bash
npx eas build --profile production --platform all
npx eas submit --profile production --platform ios
npx eas submit --profile production --platform android
```

Fill Apple/Google IDs in [`eas.json`](../eas.json) before submit.
