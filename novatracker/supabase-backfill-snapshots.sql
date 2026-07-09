-- Backfill snapshot baseline from current tracking_links data
-- Run this ONCE after creating the tracking_snapshots table
-- It seeds today's subs_received as the first data point for every link

INSERT INTO tracking_snapshots (tracking_link, model, subs_received, snapped_at)
SELECT tracking_link, model, subs_received, now()
FROM tracking_links
WHERE subs_received > 0;
