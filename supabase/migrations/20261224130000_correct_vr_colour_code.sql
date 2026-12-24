-- A legacy note once misspelt GMK's V4 as VR. The note has been corrected, but
-- the import never removes colours, so the misspelling stayed.
SELECT private.merge_color('GMK ABS', 'VR', 'GMK ABS', 'V4');

DROP FUNCTION private.merge_color(text, text, text, text);
