-- Holds the colour hex lookup that tooling builds from third-party charts.
-- The bucket has no storage policies, so only the service role can read or
-- write it: the lookup must not be published.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('colour-hex', 'colour-hex', false, 5242880, ARRAY['application/json']);
