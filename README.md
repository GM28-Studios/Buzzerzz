# Order in the House

Online classroom buzzer for the U.S. lawmaking process. Run locally with Node 20+ and `npm start`; Render uses the same command and PORT. The GitHub Pages entry page redirects to Render. Every device joins the same server room.

Default: three teams of four, fifteen seconds, 1,500 points to win. Questions are selected by the host from five categories and scored automatically. Each team can hold one perk drop; the server validates each use. No board or dice.

Rooms are in-memory; a server restart or redeploy clears existing rooms.

Run `npm test` for HTTP multiplayer regression tests. 
