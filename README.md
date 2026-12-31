# Delhi NCR Metro Map

Delhi Metro, Noida Aqua Line and Rapid Metro Gurugram map with a client-side route planner.

## Run locally
    npm install
    npm run dev

## Deploy on Vercel
1. Push this folder to a GitHub repository.
2. Import it at vercel.com/new and keep the Next.js defaults.
3. Deploy. No API keys are needed. Optional tile keys are listed in `.env.example`.

The default OpenStreetMap tiles are for light use; add a tile key if traffic grows.

## Disclaimer: approximate coordinates
This is an unofficial map. The positions below are hand-placed estimates, not surveyed or official.

**Operational (1):** Krishna Park Extension.

**Under construction (22):** Keshopur, Paschim Vihar, Mangolpuri, West Enclave, Pushpanjali, Ashok Vihar, Derawal Nagar, Ghanta Ghar, Sadar Bazar, Nabi Karim, Mahipalpur, Vasant Kunj, Kishangarh, Chhatarpur Mandir, IGNOU, Neb Sarai, Saket G Block, Ambedkar Nagar, Khanpur, Sangam Vihar - Tigri, Anandmayee Marg Junction, Tughlakabad Railway Colony.

**Planned (36):** Andrews Ganj, Greater Kailash-I, Pushpa Bhawan, Saket District Centre, Daya Basti, Sarai Rohilla, Ajmal Khan Park, LNJP Hospital, Rohini Sector 25, Rohini Sector 26, Rohini Sector 31, Rohini Sector 32, Rohini Sector 36, Barwala, Rohini Sector 35, Rohini Sector 34, Bawana Industrial Area Sector 3-4, Bawana Industrial Area Sector 1-2, Bawana JJ Colony, Sanoth, New Sanoth, Narela Depot Station, Bhorgarh Village, Anaj Mandi Narela, Narela DDA Sports Complex, Narela, Narela Sector 5, Kundli, Nathupur, Kartavya Bhawan, India Gate, War Memorial - High Court, Baroda House, Bharat Mandapam, Sarita Vihar Depot, Madanpur Khadar.

Also approximate: distances (straight line, so fares are indicative), under-construction, planned and walking
times, and a few hops where the source data was implausible. Aqua, Airport Express and Rapid Metro fares are
not included in estimates.

## Data sources
DMRC/NMRC data extracts from github.com/Kitteshwar/delhi-transit-map. Aqua Line positions
© OpenStreetMap contributors.

## Controls
Ctrl + mouse wheel rotates the map. Esc closes panels and clears the route. `memory.json` records project status.

## MCP endpoint
Set `MCP_SECRET` and `ADMIN_PASSWORD` (locally in `.env.local`, on Vercel in Environment Variables, then redeploy).
Endpoint: `/api/mcp` (POST, `Authorization: Bearer <secret>` or `?key=`). Admin and test page: `/mcp`.
