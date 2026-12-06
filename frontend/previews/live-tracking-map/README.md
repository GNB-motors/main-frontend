# Live Tracking map preview

Run `npm run dev` from `frontend`, then open `/previews/live-tracking-map/`. The preview uses OpenFreeMap vector tiles and Esri World Imagery. It does not connect to the Live Tracking API or receive vehicle data. For the real local Live Tracking page, set `VITE_TRACKING_SHARED_BASEMAP=true` when starting Vite. The shared basemap runs in the existing 2D map so vehicle and place overlays keep their current event and marker handling. The 3D follow camera uses its existing Google renderer. `VITE_TRACKING_VECTOR_STYLE_URL` can point to an OpenMapTiles-compatible hosted style.

The outline comes from the Survey of India's [public digital outline](https://surveyofindia.gov.in/documents/Outline_of_India.rar). The preview geometry uses the shapefile's declared projection, simplifies the boundary lines by 120 metres with topology preservation, and converts to WGS84 with coordinates rounded to five decimal places. The output records the original archive SHA-256. This is a fleet-zoom preview of the national outline. State boundaries and street-zoom boundary detail need their own authoritative dataset.

At the starting zoom, the preview also draws Bankura, Durgapur and Malda from the same OpenFreeMap tiles at zoom 8. These sample labels stand in for configuring the self-hosted display tiles to include more cities at fleet zoom.
